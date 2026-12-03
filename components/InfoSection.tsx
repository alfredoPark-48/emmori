const STEPS = [
  {
    n: "01",
    title: "Elige",
    body: "Explora el menú y agrega tus bebidas favoritas a la bolsa.",
  },
  {
    n: "02",
    title: "Confirma",
    body: "Completa tus datos de entrega y revisa el resumen de tu pedido.",
  },
  {
    n: "03",
    title: "Preparamos",
    body: "Verificamos disponibilidad, preparamos y empacamos tu pedido.",
  },
  {
    n: "04",
    title: "Disfruta",
    body: "Recibe tu pedido a domicilio y consulta su estado desde tu cuenta.",
  },
];

export function InfoSection() {
  return (
    <section className="section info-section" id="logistica">
      <div className="section-heading">
        <div>
          <p className="eyebrow">A SIMPLE LITTLE PROCESS</p>
          <h2>
            De nuestra barra
            <br />
            <em>a tu puerta.</em>
          </h2>
        </div>
        <p className="section-description">
          Queremos que pedir tu bebida sea tan sencillo como disfrutarla.
        </p>
      </div>
      <div className="steps">
        {STEPS.map((step) => (
          <article key={step.n}>
            <span>{step.n}</span>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
