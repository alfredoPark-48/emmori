import { NextResponse } from "next/server";
import Stripe from "stripe";
import { markOrderPaid } from "@/lib/server/orders";

/**
 * Where Stripe tells us a payment actually happened.
 *
 * This, and not the return page, is what marks an order paid. A customer
 * can close the tab the moment the card clears and never load the page we
 * send them to, and their money would still be gone; a webhook arrives
 * whether or not anyone is looking.
 *
 * Nobody signs in here. The signature is the authentication: it proves the
 * body came from Stripe and has not been edited, which is why the raw text
 * is what gets checked rather than a re-serialised object.
 */

const API_VERSION = "2026-11-18.endive";

export async function POST(request: Request) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secretKey || !webhookSecret) {
    console.error("[stripe] webhook is not configured");
    return NextResponse.json({ error: "not configured" }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "unsigned" }, { status: 400 });
  }

  const payload = await request.text();
  const stripe = new Stripe(secretKey, { apiVersion: API_VERSION });

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      payload,
      signature,
      webhookSecret,
    );
  } catch (error) {
    // Unverified. Never read the body of one of these: anybody can post
    // here, and an unsigned body saying an order was paid is exactly what
    // an attacker would send.
    console.error("[stripe] rejected a webhook with a bad signature", error);
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      // completed fires when the session is finished, which for a card is
      // the same moment the money moves. async_payment_succeeded is the
      // later yes from a method that cannot answer immediately.
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object;

        // completed also fires for a session finished by a slow payment
        // method that has not paid yet, and an unpaid order must not be
        // marked paid. The later event will say so.
        if (session.payment_status !== "paid") {
          console.info(
            `[stripe] ${event.type} for ${session.id} is not paid yet ` +
              `(${session.payment_status}); waiting`,
          );
          break;
        }

        const orderId =
          session.client_reference_id ?? session.metadata?.orderId ?? null;
        if (!orderId) {
          console.error(
            `[stripe] ${session.id} paid but carries no order reference`,
          );
          break;
        }

        const outcome = await markOrderPaid(orderId, session.id);
        if (outcome === "unknown-order") {
          // Money taken for something this database does not have. Worth
          // shouting about: it is either a stale deploy or a real order
          // that went missing, and someone has paid either way.
          console.error(
            `[stripe] ${session.id} paid for order ${orderId}, which does not exist`,
          );
        } else {
          console.info(`[stripe] order ${orderId} ${outcome} as paid`);
        }
        break;
      }

      default:
        // Everything else is acknowledged and ignored, so Stripe stops
        // resending it.
        break;
    }
  } catch (error) {
    // Something broke on our side rather than theirs. A 500 asks Stripe to
    // try again, which is what we want: the payment is real and the order
    // is still unmarked.
    console.error(`[stripe] failed to handle ${event.type}`, error);
    return NextResponse.json({ error: "handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
