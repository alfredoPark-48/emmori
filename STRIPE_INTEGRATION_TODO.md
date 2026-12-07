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
| `return_url` | `${DOMAIN}/return?session_id={CHECKOUT_SESSION_ID}` | The real page people land on after paying. Keep the `{CHECKOUT_SESSION_ID}` template. **`/return` does not exist in this app yet** — either build it or point this at a page that does. |
| `line_items[].price` | `price_...` | A real Price ID from the [Stripe Dashboard](https://dashboard.stripe.com/prices) or API. See "The pricing mismatch" below before wiring this up. |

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

## The pricing mismatch — read before going live

This store already prices a cart on the server, from its own catalogue, in
`lib/server/orders.ts` (`priceCart`). That exists so the amount charged can
never be set by the browser.

The Checkout Session as written ignores that and sends a single fixed Price
ID. **Wiring a real Price ID into it would mean two sources of truth for
what a drink costs**, and the one Stripe charges would not be the one the
order records.

The fix is to build `line_items` from the server cart with `price_data`
rather than a fixed `price`, using the amounts `priceCart` already works
out, including the milk and cold-foam surcharges. That keeps one source of
truth and keeps the amount out of the browser's hands. This was left out
because the brief asked for the Checkout Session parameters and nothing
more.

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
2. Decide the pricing approach — see "The pricing mismatch".
3. Build the return page, or point `return_url` at a real one.
4. Link to `/pago` from the checkout flow. Nothing navigates there yet.
5. **Fulfilment.** Nothing currently marks an order paid. A Stripe webhook on
   `checkout.session.completed` is the reliable signal; the return page is
   not, because someone can close the tab before reaching it. This app
   already records orders in Postgres with a status, so a webhook would set
   that status.
6. Reconcile with the existing "Pago en línea (demostración)" option in the
   checkout modal, which does not charge anything.

## Resources

- <https://docs.stripe.com>
- <https://docs.stripe.com/mcp>
- <https://support.stripe.com>
