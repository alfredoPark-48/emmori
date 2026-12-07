import Link from "next/link";

/**
 * Shown for any address that does not match a page, and whenever code calls
 * notFound().
 *
 * Reached by accident and usually on a phone, so it is built for the small
 * screen first: one column, one obvious way out, and a second quieter one
 * for people who were looking for the menu. The circle echoes the one the
 * hero sets the cup in, so a wrong turn still looks like the same shop.
 */
export default function NotFound() {
  return (
    <main className="notfound">
      <div className="notfound-inner">
        {/* Decorative. The heading already says the page is missing, so
            reading the numeral out adds nothing but noise. */}
        <div className="notfound-art" aria-hidden="true">
          <span className="notfound-code">404</span>
        </div>

        <div className="notfound-copy">
          <h1>
            No encontramos
            <br />
            <em>esta página.</em>
          </h1>
          <p className="notfound-text">
            Puede que el enlace esté roto o que la página haya cambiado de
            lugar. Tu bolsa sigue como la dejaste.
          </p>
          <div className="notfound-actions">
            <Link className="button dark" href="/">
              Volver a la tienda
            </Link>
            <Link className="notfound-secondary" href="/#menu">
              Ver el menú
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
