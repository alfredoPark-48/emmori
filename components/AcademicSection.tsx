const TOPICS = [
  {
    n: "01",
    title: "Las 7 C del e-commerce",
    body: "Contexto, contenido, comunidad, customización, comunicación, conexión y comercio.",
  },
  {
    n: "02",
    title: "Modelo logístico",
    body: "Pedido, inventario, preparación, distribución y entrega.",
  },
  {
    n: "03",
    title: "Atención al cliente",
    body: "Canales de contacto y seguimiento de pedidos.",
  },
];

export function AcademicSection() {
  return (
    <section className="academic section">
      <div>
        <p className="eyebrow">BEHIND THE EXPERIENCE</p>
        <h2>
          Una experiencia
          <br />
          <em>bien pensada.</em>
        </h2>
        <p>
          Emmori integra experiencia de usuario, comunicación digital y
          operaciones de comercio electrónico.
        </p>
      </div>
      <div className="academic-links">
        {TOPICS.map((topic) => (
          <a href="#footer" className="academic-link" key={topic.n}>
            <span>{topic.n}</span>
            <div>
              <b>{topic.title}</b>
              <small>{topic.body}</small>
            </div>
            <span>↗</span>
          </a>
        ))}
      </div>
    </section>
  );
}
