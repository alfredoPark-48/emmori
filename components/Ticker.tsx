import { Fragment } from "react";

const PHRASES = [
  "MADE FOR YOUR MOMENT",
  "GOOD DAYS START SLOW",
  "A LITTLE MATCHA JOY",
];

function Group() {
  return (
    <div className="ticker-group">
      {PHRASES.map((phrase) => (
        <Fragment key={phrase}>
          <span>{phrase}</span>
          <b>✳</b>
        </Fragment>
      ))}
    </div>
  );
}

export function Ticker() {
  return (
    <section className="ticker">
      <div className="ticker-track">
        <Group />
        {/*
          Second copy so the scroll can loop seamlessly: the track is shifted
          by exactly half its width, which lands on the start of this copy.
          Hidden from assistive tech, and from the layout above the marquee
          breakpoint, where one centred copy fits.
        */}
        <div aria-hidden="true" className="ticker-copy">
          <Group />
        </div>
      </div>
    </section>
  );
}
