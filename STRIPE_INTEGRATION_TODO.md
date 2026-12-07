# Stripe integration — remaining steps

An embedded Stripe payment form was added. **It will not take a payment
until the placeholders below are replaced.** This file is the single source
of truth for what is left.

## Values to replace

The following values are placeholders and must be updated before going live.

**Files containing placeholders:**

- [app/api/checkout/route.ts](app/api/checkout/route.ts)

| Field | Current value | What to set |
| --- | --- | --- |
| `mode` | `payment` | `"payment"` for one-time charges, `"subscription"` for recurring billing. Drinks are one-time, so `payment` is almost certainly right. |

## Configured parameters

These parameters were configured in Checkout Studio and are already set
correctly. Do not change them by hand; change them in Studio.

**Files containing these parameters:**

- [app/api/checkout/route.ts](app/api/checkout/route.ts)

| Parameter | Value |
| --- | --- |
| `ui_mode` | `form` |
| `billing_address_collection` | `auto` |
| `phone_number_collection` | `{ enabled: false }` |
| `automatic_tax` | `{ enabled: false }` |
| `submit_type` | `auto` |
| `integration_identifier` | `custom_embedded_web_0001` |

`payment_method_collection` was configured as `always`, but it only applies
when `mode` is `"subscription"`. The session is `"payment"`, so it is left
out. Add it if these ever become subscriptions.

## Pricing

The session charges the cart the server is holding, priced by the same
`priceCart` in `lib/server/orders.ts` that the order is written from. One
source of truth: the amount taken from a card and the amount recorded
against the order cannot drift apart.

`line_items` are built with `price_data` rather than a Price ID from the
Dashboard. A drink's cost depends on its milk and whether it has cold foam,
so a fixed Price could only ever be right for one combination. Amounts are
sent in centavos, currency `mxn`, and the line name carries the
customisation so it reads properly on the receipt:

```
line_items[0][price_data][unit_amount] = 10500
line_items[0][price_data][product_data][name] = Classic Matcha Latte (Avena · Cold foam · Con hielo)
```

The browser sends nothing: not the drinks, not the quantities, not the
money. An empty bag answers 400, as does a drink withdrawn from the menu
while it sat there.

**Delivery is not charged here.** The shop quotes it by zone, and it is not
in the order's subtotal either, so the two still agree. Add it as another
line item, or as `shipping_options`, whenever it becomes a real number.

## Setup

1. Install dependencies — `stripe` is already in `package.json`:

   ```bash
   npm install
   ```

2. Set these environment variables (see [.env.example](.env.example)). On
   Railway, set them on the `emmori` service rather than in a file:

   | Variable | Where it is read | Notes |
   | --- | --- | --- |
   | `STRIPE_SECRET_KEY` | Server only | `sk_test_...`. Must **never** carry the `NEXT_PUBLIC_` prefix. |
   | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Browser | `pk_test_...`. Next.js only exposes variables to the browser with this prefix, so it is required here. |
   | `DOMAIN` | Server | Base URL for `return_url`, e.g. `https://emmori.up.railway.app` or `http://localhost:3000`. |

   Get the keys from <https://dashboard.stripe.com/test/apikeys>. Keep them
   out of the repository.

## What was added

```
app/api/checkout/route.ts   POST — creates the Checkout Session, returns its client secret
app/pago/page.tsx           The page that mounts the embedded payment form
app/return/page.tsx         Where Stripe sends people back to afterwards
```

Nothing else was changed. The existing checkout modal, orders and cart are
untouched, and nothing links to `/pago` yet.

## How it works

1. The browser loads `/pago`, which pulls Stripe.js from
   `https://js.stripe.com/dahlia/stripe.js`. It is never bundled or
   self-hosted — the card fields have to come from Stripe for PCI, and they
   render inside an iframe this app cannot read.
2. The page calls `POST /api/checkout`.
3. That route creates a Checkout Session and answers with
   `{ client_secret }` as JSON, not a redirect.
4. The page passes the secret to `stripe.initCheckoutFormSdk`, creates the
   form, mounts it on `#checkout-form`, and wires the `confirm` event to
   `actions.confirm`.

`POST /api/checkout` **requires a signed-in session** and answers `401`
otherwise, which matches every other write in this app and stops anyone
opening sessions against the Stripe account anonymously. Sign in first when
testing, or the page will show "Inicia sesión."

The API version is pinned to `2026-11-18.endive` in the route. That is what
`stripe@23.2.0` ships with and is later than the `2026-03-25.dahlia` the
embedded form requires. It is pinned so upgrading the package cannot move
the API version without someone deciding to.

## The return page

`return_url` points at `/return`, which reads the outcome from Stripe with
the secret key rather than believing the query string. A `session_id` in a
URL is only what the browser was pointed at, so trusting it would let
anyone show themselves a receipt by typing a different address.

It treats a session as paid only when `status` is `complete` **and**
`payment_status` is `paid`. Stripe can finish a session without the money
having moved, and that must not read as a receipt.

| Session | What the page says |
| --- | --- |
| `complete` + `paid` | Payment received, with the amount, the receipt email and the session reference |
| `complete`, not `paid` | Not completed, with a way back to pay |
| `open` | Not completed, with a way back to pay |
| `expired` | Session expired, start again |
| missing or unknown id | Could not confirm, with advice to ask before paying twice |

`await connection()` runs before the Stripe call. The SDK reads the clock
while it works, and `cacheComponents` rejects a clock read in a prerender,
so without it the page renders its loading state and then hangs. Keep it.

**The page reports a payment; it does not record one.** No order is written
when someone pays, which is what the fulfilment note below is about. For
now the session reference shown on the page is the only thread back to the
money, which is why the page tells people to keep it.

## Testing

Use test keys (`sk_test_` / `pk_test_`) and these cards, with any future
expiry, any CVC and any postcode:

| Card | Number | Result |
| --- | --- | --- |
| Visa | `4242 4242 4242 4242` | Succeeds |
| Visa (debit) | `4000 0566 5566 5556` | Succeeds |
| Generic decline | `4000 0000 0000 0002` | Declined |
| Insufficient funds | `4000 0000 0000 9995` | Declined |
| Requires authentication | `4000 0025 0000 3155` | 3D Secure prompt |

More at <https://docs.stripe.com/testing>.

## Next steps

1. Replace the placeholders in the table at the top.
2. Link to `/pago` from the checkout flow. Nothing navigates there yet, and
   there is a decision in the way: placing an order empties the cart, and
   `/api/checkout` prices the cart, so paying has to happen **before** the
   order is placed or there is nothing left to charge. Either move payment
   ahead of the order, or give the session an order to read from.
3. **Fulfilment.** Nothing currently marks an order paid. A Stripe webhook on
   `checkout.session.completed` is the reliable signal; the return page is
   not, because someone can close the tab before reaching it. This app
   already records orders in Postgres with a status, so a webhook would set
   that status. The session carries no reference to a cart or an order yet;
   `metadata` or `client_reference_id` is where that link belongs, and the
   webhook will need it to know what it is confirming.
4. Reconcile with the existing "Pago en línea (demostración)" option in the
   checkout modal, which does not charge anything.

## Resources

- <https://docs.stripe.com>
- <https://docs.stripe.com/mcp>
- <https://support.stripe.com>
