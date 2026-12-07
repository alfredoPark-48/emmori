import { NextResponse } from "next/server";
import Stripe from "stripe";
import { findPayableOrder } from "@/lib/server/orders";
import { currentUser } from "@/lib/server/session";
import { optionsSummary } from "@/lib/options";
import { productById } from "@/lib/products";

/**
 * Creates a Stripe Checkout Session for an order and hands back its client
 * secret.
 *
 * Signing in is required, as it is for every other write here, and the order
 * is looked up against that account, so an order id from somewhere else
 * cannot be used to open a payment against somebody else's order.
 */

// Pinned rather than left to the SDK, so upgrading the package cannot move
// the API version underneath this code. 2026-11-18.endive is what stripe
// 23.2.0 ships with and is later than the 2026-03-25.dahlia the embedded
// form needs.
const API_VERSION = "2026-11-18.endive";

/** The shop prices in Mexican pesos, and unit_amount is in centavos. */
const CURRENCY = "mxn";

export async function POST(request: Request) {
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

    const body = (await request.json().catch(() => ({}))) as {
      orderId?: unknown;
    };
    const orderId = typeof body.orderId === "string" ? body.orderId : "";
    if (!orderId) {
      return NextResponse.json(
        { error: "Falta el pedido a pagar." },
        { status: 400 },
      );
    }

    // The amount comes from what the order already recorded, which is what
    // the catalogue priced when it was placed. The browser sends an id and
    // nothing else: not the drinks, not the quantities, not the money.
    const order = await findPayableOrder(orderId, user.id);
    if (!order) {
      return NextResponse.json(
        { error: "No encontramos ese pedido." },
        { status: 404 },
      );
    }
    if (order.paidAt) {
      return NextResponse.json(
        { error: "Ese pedido ya está pagado." },
        { status: 409 },
      );
    }
    if (order.lines.length === 0) {
      return NextResponse.json(
        { error: "Ese pedido no tiene productos." },
        { status: 400 },
      );
    }

    const lineItems = order.lines.map((line) => {
      const product = productById(line.productId);
      return {
        quantity: line.qty,
        price_data: {
          currency: CURRENCY,
          // Built here rather than from a Price in the Dashboard: a drink's
          // cost depends on its milk and whether it has cold foam, so a
          // fixed Price could only ever be right for one combination.
          unit_amount: line.unitPrice,
          product_data: {
            name: `${product?.name ?? line.productId} (${optionsSummary(line.options)})`,
          },
        },
      };
    });

    const stripe = new Stripe(secretKey, { apiVersion: API_VERSION });
    const domain =
      process.env.DOMAIN ??
      (process.env.RAILWAY_PUBLIC_DOMAIN
        ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
        : "http://localhost:3000");

    const session = await stripe.checkout.sessions.create({
      ui_mode: "form",
      mode: "payment",
      billing_address_collection: "auto",
      phone_number_collection: { enabled: false },
      automatic_tax: { enabled: false },
      submit_type: "auto",
      integration_identifier: "custom_embedded_web_0001",
      return_url: `${domain}/return?session_id={CHECKOUT_SESSION_ID}`,
      line_items: lineItems,
      // How the webhook knows what it is confirming. Both are set: the
      // reference is the documented place for it, and the metadata survives
      // being read from an event whose shape expands later.
      client_reference_id: order.id,
      metadata: { orderId: order.id },
    });

    return NextResponse.json({ client_secret: session.client_secret });
  } catch (error) {
    console.error("[stripe]", error);
    return NextResponse.json(
      { error: "No pudimos iniciar el pago." },
      { status: 500 },
    );
  }
}
