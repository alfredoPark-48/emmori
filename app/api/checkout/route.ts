import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getCart } from "@/lib/server/cart";
import { InvalidOrder, priceCart } from "@/lib/server/orders";
import { currentUser } from "@/lib/server/session";
import { optionsSummary } from "@/lib/options";
import { productById } from "@/lib/products";

/**
 * Creates a Stripe Checkout Session for the embedded payment form and hands
 * back its client secret.
 *
 * Signing in is required, as it is for every other write here and for the
 * checkout itself, so the endpoint cannot be used anonymously to open
 * sessions against the Stripe account.
 */

// Pinned rather than left to the SDK, so upgrading the package cannot move
// the API version underneath this code. 2026-11-18.endive is what stripe
// 23.2.0 ships with and is later than the 2026-03-25.dahlia the embedded
// form needs.
const API_VERSION = "2026-11-18.endive";

/** The shop prices in Mexican pesos, and unit_amount is in centavos. */
const CURRENCY = "mxn";

export async function POST() {
  try {
    const user = await currentUser();
    if (!user) {
      return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
    }

    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      console.error("[stripe] STRIPE_SECRET_KEY is not set");
      return NextResponse.json(
        { error: "El pago en línea no está disponible." },
        { status: 503 },
      );
    }

    // The same cart and the same prices the order will be written from. The
    // browser sends nothing: not the drinks, not the quantities, not the
    // money. Delivery is quoted separately by the shop and is not part of
    // this, exactly as it is not part of the order's subtotal.
    const priced = priceCart(await getCart({ userId: user.id }));

    const lineItems = priced.map((line) => {
      const product = productById(line.id);
      return {
        quantity: line.qty,
        price_data: {
          currency: CURRENCY,
          // Built here rather than from a Price in the Dashboard: a drink's
          // cost depends on its milk and whether it has cold foam, so a
          // fixed Price could only ever be right for one combination.
          unit_amount: line.unitPrice,
          product_data: {
            name: `${product?.name ?? line.id} (${optionsSummary(line.options)})`,
          },
        },
      };
    });

    const stripe = new Stripe(secretKey, { apiVersion: API_VERSION });
    const domain = process.env.DOMAIN ?? "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
      ui_mode: "form",
      mode: "payment",
      billing_address_collection: "auto",
      phone_number_collection: { enabled: false },
      automatic_tax: { enabled: false },
      submit_type: "auto",
      integration_identifier: "custom_embedded_web_0001",
      // TODO: placeholder. See STRIPE_INTEGRATION_TODO.md.
      return_url: `${domain}/return?session_id={CHECKOUT_SESSION_ID}`,
      line_items: lineItems,
    });

    return NextResponse.json({ client_secret: session.client_secret });
  } catch (error) {
    // An empty bag, or a drink taken off the menu while it sat there. That
    // is the customer's situation to fix, not a fault.
    if (error instanceof InvalidOrder) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[stripe]", error);
    return NextResponse.json(
      { error: "No pudimos iniciar el pago." },
      { status: 500 },
    );
  }
}
