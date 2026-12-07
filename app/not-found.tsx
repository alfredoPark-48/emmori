import Link from "next/link";

/**
 * Shown for any address that does not match a page, and whenever code calls
 * notFound(). Deliberately plain: it is reached by accident, so it says what
 * happened and offers the way back rather than trying to sell anything.
 */
export default function NotFound() {
  return (
    <main className="section">
      <p className="eyebrow">404</p>
      <h2>Esta página no existe.</h2>
      <p>
        Puede que el enlace esté roto o que la página haya cambiado de lugar. Tu
        bolsa sigue como la dejaste.
      </p>
      <p style={{ marginTop: 20 }}>
        <Link className="button dark" href="/">
          Volver a la tienda
        </Link>
      </p>
      <p>
        O <Link className="text-link" href="/#menu">ver el menú</Link>.
      </p>
    </main>
  );
}
