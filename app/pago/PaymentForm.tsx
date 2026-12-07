"use client";

import Script from "next/script";
import { useRef, useState } from "react";

/**
 * The embedded Stripe payment form for one order.
 *
 * Stripe.js is loaded from Stripe's own domain and never bundled: PCI rules
 * require the card fields to come from Stripe, and they render inside an
 * iframe this page cannot read.
 */

const APPEARANCE = {
  theme: "stripe",
  labels: "auto",
  inputs: "spaced",
  variables: {
    borderRadius: "4px",
    colorBackground: "#ffffff",
    colorDanger: "#df1b41",
    colorPrimary: "#0570de",
    colorSuccess: "#00c853",
    colorText: "#30313d",
    fontFamily: "default",
    fontSizeBase: "16px",
    spacingUnit: "4px",
  },
};

interface CheckoutForm {
  mount: (selector: string) => void;
  on: (event: "confirm", handler: (payload: unknown) => void) => void;
}

interface LoadActionsResult {
  type: string;
  actions: {
    confirm: (options: { formConfirmEvent: unknown }) => Promise<void>;
  };
}

interface CheckoutSdk {
  createForm: (options: { layout: string }) => CheckoutForm;
  loadActions: () => Promise<LoadActionsResult>;
}

type StripeGlobal = (key: string) => {
  initCheckoutFormSdk: (options: {
    clientSecret: string;
    appearance: typeof APPEARANCE;
  }) => CheckoutSdk;
};

export function PaymentForm({ orderId }: { orderId: string }) {
  const [error, setError] = useState<string | null>(null);
  // The form is mounted once. React may run effects or callbacks twice in
  // development, and mounting twice would leave two iframes behind.
  const started = useRef(false);

  async function start() {
    if (started.current) return;
    started.current = true;

    if (!orderId) {
      setError("No sabemos qué pedido quieres pagar.");
      return;
    }

    const stripeGlobal = (window as unknown as { Stripe?: StripeGlobal })
      .Stripe;
    const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

    if (!stripeGlobal) {
      setError("No pudimos cargar el formulario de pago.");
      return;
    }
    if (!publishableKey) {
      setError("Falta configurar NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY.");
      return;
    }

    try {
      // Awaited rather than handed over as a promise, so a refused or failed
      // request becomes a message on the page instead of an opaque failure
      // inside the iframe.
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const body = (await response.json()) as {
        client_secret?: string;
        error?: string;
      };
      if (!response.ok || !body.client_secret) {
        setError(body.error ?? "No pudimos iniciar el pago.");
        return;
      }

      const stripe = stripeGlobal(publishableKey);
      const checkout = stripe.initCheckoutFormSdk({
        clientSecret: body.client_secret,
        appearance: APPEARANCE,
      });

      const form = checkout.createForm({ layout: "expanded" });
      form.mount("#checkout-form");

      const loadActionsResult = await checkout.loadActions();
      if (loadActionsResult.type === "success") {
        form.on("confirm", async (event) => {
          try {
            await loadActionsResult.actions.confirm({
              formConfirmEvent: event,
            });
          } catch (confirmError) {
            console.error("Payment confirmation error:", confirmError);
          }
        });
      }
    } catch (startError) {
      console.error("[checkout]", startError);
      setError("No pudimos iniciar el pago. Inténtalo de nuevo.");
    }
  }

  return (
    <main className="section">
      <Script
        src="https://js.stripe.com/dahlia/stripe.js"
        strategy="afterInteractive"
        onReady={() => {
          void start();
        }}
      />
      <p className="eyebrow">CHECKOUT</p>
      <h2>Pagar tu pedido.</h2>
      <p className="notfound-text" style={{ margin: "0 0 18px" }}>
        Pedido <b>{orderId}</b>
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div id="checkout-form" />
    </main>
  );
}
