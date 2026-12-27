"use client";

import { useState } from "react";
import { SealMark } from "./SealMark";

const phases = [
  { label: "Seal", heading: "Three offers. None visible.", detail: "Dealers commit their bids before the deadline. Prices stay with each dealer until the reveal window.", values: ["Sealed", "Sealed", "Sealed"] },
  { label: "Reveal", heading: "The prices are now comparable.", detail: "The original offer must match its commitment. A changed or invalid reveal cannot win.", values: ["22,850 EURC", "22,920 EURC", "Invalid reveal"] },
  { label: "Settle", heading: "One winner. Both sides settle.", detail: "The highest eligible net amount wins. Settlement requires a fresh, in-range reference price; losing collateral is returned according to protocol rules.", values: ["Collateral returned", "Winner · 22,920 EURC", "Penalty applied"] },
];

const makers = ["Northwind", "Helios", "Cobalt"];
export function AuctionPreview() {
  const [phase, setPhase] = useState(0);
  const current = phases[phase];
  return (
    <figure className="sq-auction" aria-labelledby="example-title">
      <header className="sq-auction-top">
        <div><span className="sq-overline">THE SEALED AUCTION</span><h2 id="example-title">RFQ <span>001</span></h2></div>
        <span className="sq-sample">Illustrative example</span>
      </header>
      <dl className="sq-ticket">
        <div><dt>Sell</dt><dd>25,000 <small>USDC</small></dd></div>
        <span aria-hidden="true">→</span>
        <div><dt>Minimum receive</dt><dd>22,800 <small>EURC</small></dd></div>
      </dl>
      <div className="sq-auction-visual" aria-live="polite" aria-atomic="true">
        <div className="sq-envelopes">
          {makers.map((name, i) => (
            <article key={name} className={`sq-envelope sq-envelope-${i} ${phase > 0 ? "sq-open" : ""} ${phase === 2 && i === 1 ? "sq-winning" : ""}`}>
              <header><span>0{i+1}</span><span>OFFER</span></header>
              <div className="sq-envelope-glyph" aria-hidden="true"><SealMark /></div>
              <div className="sq-envelope-copy"><span>{name}</span><strong>{current.values[i]}</strong></div>
            </article>
          ))}
        </div>
        <div className="sq-auction-caption"><span className="sq-stepnum">0{phase + 1}</span><div><h3>{current.heading}</h3><p>{current.detail}</p></div></div>
      </div>
      <div className="sq-phase-controls" role="group" aria-label="Preview auction phase">
        {phases.map(({ label }, index) => <button key={label} type="button" aria-pressed={phase === index} onClick={() => setPhase(index)}><span>0{index + 1}</span>{label}<span aria-hidden="true">→</span></button>)}
      </div>
      <figcaption>Interactive example using fictional amounts. No funds are moved.</figcaption>
    </figure>
  );
}
