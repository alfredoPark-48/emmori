import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentForm } from "./PaymentForm";

export const metadata: Metadata = {
  title: "Emmori Matcha | Pagar",
};

/**
 * Which order is being paid comes from the address, and reading that is
 * what makes a request dynamic, so under cacheComponents it has to sit
 * behind a Suspense boundary.
 */
export default function PaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  return (
    <Suspense fallback={<main className="section">Cargando…</main>}>
      <Payment params={searchParams} />
    </Suspense>
  );
}

async function Payment({ params }: { params: Promise<{ order?: string }> }) {
  const { order } = await params;
  return <PaymentForm orderId={order ?? ""} />;
}
