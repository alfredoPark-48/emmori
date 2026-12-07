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
| `STRIPE_WEBHOOK_SECRET` | Server only | `whsec_...`, from the webhook endpoint in the Dashboard or from `stripe listen`. Without it the webhook refuses every delivery and **nothing is ever marked paid**. |
   | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Browser | `pk_test_...`. Next.js only exposes variables to the browser with this prefix, so it is required here. |
   | `DOMAIN` | Server | Base URL for `return_url`. Falls back to Railway's own `RAILWAY_PUBLIC_DOMAIN`, then to localhost, so an unset value in production no longer sends people to their own machine. |

3. Point a webhook endpoint at `https://<your-domain>/api/webhooks/stripe`
   and subscribe it to `checkout.session.completed` and
   `checkout.session.async_payment_succeeded`. Locally:
   `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.

   Get the keys from <https://dashboard.stripe.com/test/apikeys>. Keep them
   out of the repository.

## What was added

```
app/api/checkout/route.ts   POST — creates the Checkout Session, returns its client secret
app/pago/page.tsx           The page that mounts the embedded payment form
app/return/page.tsx         Where Stripe sends people back to afterwards
app/api/webhooks/stripe/    POST — the only thing that marks an order paid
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

The page reports what Stripe says; the webhook is what records it. The two
can briefly disagree, because somebody can get back here before the webhook
lands. That is fine: the page is telling them about their payment, and
«Mis pedidos» is where the recorded state lives.

## How an order gets paid

1. The order is placed as it always was, and the bag is emptied. Its status
   is `Pedido recibido` and `paid_at` is null.
2. The confirmation offers **Pagar ahora**, which goes to
   `/pago?order=EM-...`.
3. `POST /api/checkout` prices that **order**, not the cart. The cart is
   already empty by then, which is why it could never have been the source.
   The session carries `client_reference_id` and `metadata.orderId`.
4. The customer pays in the embedded form.
5. Stripe calls the webhook. It verifies the signature, checks
   `payment_status` really is `paid`, and sets `paid_at`, `status` to
   `Pago confirmado`, and `stripe_session_id`.

Nobody signs in to the webhook: the signature is the authentication. An
unsigned or wrongly-signed delivery is refused with 400 and its body is
never read, because anyone can post to that address and a forged body
claiming an order was paid is exactly what they would send.

It is safe to call twice, because Stripe will call twice. The update only
matches an order that is not yet paid, so a retry changes nothing and still
answers 200. A delivery that fails on our side answers 500 so Stripe
retries; one we simply do not act on answers 200 so it stops.

If a second, different session reports paying an order that is already
paid, the handler logs an error naming both sessions. That is a probable
double charge and somebody is owed a refund — no code should decide that
quietly.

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

1. Confirm `mode`, the only remaining placeholder in the table at the top.
2. **Charge for delivery.** Still not charged, here or in the order's
   subtotal, so the two agree — but it is real money not being collected.
   Another line item, or `shipping_options`.
3. **An order left unpaid stays unpaid forever.** Choosing «Pagar después»,
   or closing the tab, leaves an order nobody will chase. There is no
   expiry, no reminder, and no way for the customer to return to paying it
   from «Mis pedidos». Worth a link there at least.
4. **Refunds and cancellations** have no path at all. Cancelling a paid
   order in the admin screen does not return the money.
5. Repeated `POST /api/checkout` for one order opens a new Stripe session
   each time. Harmless — only one can be paid before the order is marked —
   but it litters the Dashboard.

## Resources

- <https://docs.stripe.com>
- <https://docs.stripe.com/mcp>
- <https://support.stripe.com>
