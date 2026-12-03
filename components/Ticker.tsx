import { Fragment } from "react";

const PHRASES = [
  "MADE FOR YOUR MOMENT",
  "GOOD DAYS START SLOW",
  "A LITTLE MATCHA JOY",
];

export function Ticker() {
  return (
    <section className="ticker">
      {PHRASES.map((phrase) => (
        <Fragment key={phrase}>
          <span>{phrase}</span>
          <b>✳</b>
        </Fragment>
      ))}
    </section>
  );
}
