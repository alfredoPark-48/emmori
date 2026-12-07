import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import Stripe from "stripe";
import { money } from "@/lib/format";

/**
 * Where Stripe sends people back to after the payment form.
 *
 * The outcome is read from Stripe with the secret key, never from the query
 * string. Anything in the URL is just whatever the browser was pointed at,
 * so treating it as proof of payment would mean anyone could claim to have
 * paid by typing a different address.
 */

export const metadata: Metadata = {
  title: "Emmori Matcha | Tu pago",
};

const API_VERSION = "2026-11-18.endive";

type Outcome =
  | {
      state: "paid";
      amount: number | null;
      email: string | null;
      ref: string;
      orderId: string | null;
    }
  | { state: "unpaid" }
  | { state: "expired" }
  | { state: "unknown"; detail: string };

async function readOutcome(sessionId: string | undefined): Promise<Outcome> {
  if (!sessionId) {
    return { state: "unknown", detail: "No vino el identificador del pago." };
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    console.error("[stripe] STRIPE_SECRET_KEY is not set");
    return {
      state: "unknown",
      detail: "El pago en línea no está configurado.",
    };
  }

  try {
    const stripe = new Stripe(secretKey, { apiVersion: API_VERSION });
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    // "complete" means Stripe finished with the session; whether money
    // actually moved is payment_status, so both have to agree.
    if (session.status === "complete" && session.payment_status === "paid") {
      return {
        state: "paid",
        amount: session.amount_total,
        email: session.customer_details?.email ?? null,
        ref: session.id,
        orderId:
          session.client_reference_id ?? session.metadata?.orderId ?? null,
      };
    }
    if (session.status === "expired") return { state: "expired" };
    return { state: "unpaid" };
  } catch (error) {
    console.error("[stripe] could not read the session", error);
    return { state: "unknown", detail: "No pudimos confirmar tu pago." };
  }
}

/**
 * The shell renders without waiting on anything, so the page is useful the
 * moment it opens. Reading the query string is what makes a request dynamic,
 * and under cacheComponents that has to sit behind a Suspense boundary, so
 * the Stripe lookup streams in underneath this.
 */
export default function ReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  return (
    <main className="section">
      <p className="eyebrow">PAGO</p>
      <Suspense fallback={<h2>Confirmando tu pago…</h2>}>
        <Outcome params={searchParams} />
      </Suspense>
      <p style={{ marginTop: 24 }}>
        <Link href="/">Volver a la tienda</Link>
      </p>
    </main>
  );
}

async function Outcome({
  params,
}: {
  params: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await params;
  // The Stripe SDK reads the clock while it works, and cacheComponents
  // rejects a clock read in a prerender, so the request has to be marked as
  // request-time before the SDK is touched. Without this the page renders
  // its fallback and then hangs.
  await connection();
  const outcome = await readOutcome(session_id);

  return (
    <>
      {outcome.state === "paid" && (
        <>
          <h2>Recibimos tu pago.</h2>
          <p>
            Gracias. Nos pondremos en contacto para coordinar la entrega y
            confirmarte el costo de envío según tu zona.
          </p>
          <div className="notice">
            {outcome.orderId && (
              <>
                Pedido: <b>{outcome.orderId}</b>
                <br />
              </>
            )}
            {outcome.amount !== null && (
              <>
                Pagado: <b>{money(outcome.amount / 100)}</b>
                <br />
              </>
            )}
            {outcome.email && (
              <>
                Recibo enviado a: <b>{outcome.email}</b>
                <br />
              </>
            )}
            Referencia: <b>{outcome.ref}</b>
          </div>
          <p>
            Puedes seguir tu pedido en «Mis pedidos». Si necesitas escribirnos,
            esa referencia es con lo que localizamos tu pago.
          </p>
        </>
      )}

      {outcome.state === "unpaid" && (
        <>
          <h2>Tu pago no se completó.</h2>
          <p>
            No se te cobró nada. Tu bolsa sigue como la dejaste, así que puedes
            volver a intentarlo cuando quieras.
          </p>
          <Link className="button dark" href="/pago">
            Volver a intentar
          </Link>
        </>
      )}

      {outcome.state === "expired" && (
        <>
          <h2>La sesión de pago expiró.</h2>
          <p>
            No se te cobró nada. Vuelve a empezar el pago desde tu bolsa y
            tendrás una sesión nueva.
          </p>
          <Link className="button dark" href="/pago">
            Empezar de nuevo
          </Link>
        </>
      )}

      {outcome.state === "unknown" && (
        <>
          <h2>No pudimos confirmar tu pago.</h2>
          <p className="form-error" role="alert">
            {outcome.detail}
          </p>
          <p>
            Si crees que ya se te cobró, escríbenos antes de intentar otra vez y
            lo revisamos.
          </p>
        </>
      )}
    </>
  );
}
