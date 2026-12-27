import Link from "next/link";
import { AuctionPreview } from "@/components/AuctionPreview";
import { SealMark } from "@/components/SealMark";
import "./landing.css";

const stages = [
  { title: "Set the terms.", detail: "A treasury specifies the asset, exact sell amount, minimum receive, eligible dealers and deadlines. The funds are reserved." },
  { title: "Seal the offers.", detail: "Each eligible dealer locks collateral and commits a fingerprint of their quote. Competing offers remain hidden." },
  { title: "Open the seals.", detail: "After the deadline, dealers reveal their original quote. The contract checks each against its commitment." },
  { title: "Settle together.", detail: "The highest eligible net receive wins. If the reference price passes the freshness and deviation checks, both asset transfers execute in one transaction." },
];
const principles = [
  { n: "01", title: "No peeking.", text: "Keep offer amounts private until the reveal window. A commitment binds a dealer to the offer without disclosing its price." },
  { n: "02", title: "Rules before bids.", text: "The minimum receive, eligible dealers, collateral and deadlines are fixed before offers arrive. The winner is selected by a deterministic rule." },
  { n: "03", title: "Real settlement evidence.", text: "Both sides move together or neither does. If the reference price is stale or outside the permitted range, settlement pauses." },
];
const questions = [
  ["What is an RFQ?", "A request for quote is a request for dealers to price a fixed trade. Instead of calling them individually, the treasury can ask several eligible dealers at once."],
  ["Can anyone change a sealed quote?", "A dealer opens its original commitment with the quote and secret salt. The program rejects a reveal that does not match the original commitment."],
  ["How does SealQuote choose a winner?", "The highest eligible net receive wins. If two offers tie, the earliest commitment wins; the maker ID resolves any remaining tie."],
  ["Do I need a wallet to try it?", "No. The simulator uses a fictional ledger and seeded demo members. The separate test network console requires a compatible Stellar wallet and uses test assets."],
  ["Can I trade real money?", "No. SealQuote is a test-network demonstration and has not been audited for production funds. The simulator reference price is a fixture, not a live market feed."],
];
export default function Home() {
  return <div className="sq-site">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="sq-public-header">
      <Link href="/" className="sq-wordmark"><SealMark />SealQuote<span className="sq-wordmark-period">.</span></Link>
      <nav aria-label="Primary"><a href="#product">Product</a><a href="#workflow">How it works</a><a href="#evidence">Proof</a><a href="#faq">FAQ</a></nav>
      <Link href="/terminal" className="sq-header-cta">Open desk <span aria-hidden="true">→</span></Link>
    </header>
    <main id="main">
      <section className="sq-hero">
        <div className="sq-hero-inner">
          <div className="sq-hero-copy">
            <div className="sq-kicker"><i aria-hidden="true"/> Private bids. Open rules.</div>
            <h1>Make the market compete.</h1>
            <p>Invite dealers to price your treasury FX trade. Keep their offers sealed until the deadline, compare the bids and settle both sides together.</p>
            <div className="sq-actions"><Link href="/terminal" className="sq-primary">Try the trading desk <span aria-hidden="true">→</span></Link><Link href="/testnet" className="sq-secondary">Explore the contract <span aria-hidden="true">→</span></Link></div>
            <div className="sq-demo-note"><span aria-hidden="true">●</span> No wallet needed for the simulator.</div>
          </div>
          <div className="sq-hero-preview">
            <div className="sq-preview-glow" aria-hidden="true" />
            <div className="sq-product-frame">
              <header className="sq-frame-header"><div><SealMark /><strong>SealQuote</strong><span aria-hidden="true">/</span><span>Auction preview</span></div><span className="sq-frame-status"><span aria-hidden="true" />Interactive preview</span></header>
              <div className="sq-frame-body">
                <aside className="sq-frame-nav" aria-label="Explore the working desks"><p>Workspace</p><Link href="/terminal"><span aria-hidden="true">▤</span> Request book</Link><Link href="/rfqs/new"><span aria-hidden="true">＋</span> Create RFQ</Link><Link href="/maker"><span aria-hidden="true">◇</span> Maker desk</Link><Link href="/risk"><span aria-hidden="true">◉</span> Risk controls</Link><div className="sq-frame-nav-note"><span>Live preview</span><p>Try the three phases in this example without a wallet.</p></div></aside>
                <AuctionPreview />
              </div>
            </div>
          </div>
        </div>
        <div className="sq-hero-foot"><span><b>01</b> Price discovery</span><span><b>02</b> Commit–reveal</span><span><b>03</b> Atomic settlement</span></div>
      </section>
      <section id="product" className="sq-content sq-principles">
        <div className="sq-section-label"><span>01</span> THE PRINCIPLE</div>
        <div className="sq-section-heading"><h2>Price the trade.<br/><em>Not the other bids.</em></h2><p>Competitive execution works when everyone bids on the same terms. SealQuote removes the opportunity to copy a competing offer before the reveal period.</p></div>
        <div className="sq-principle-grid">{principles.map(p => <article key={p.n}><span className="sq-serial">{p.n}/</span><h3>{p.title}</h3><p>{p.text}</p></article>)}</div>
      </section>
      <section id="workflow" className="sq-workflow">
        <div className="sq-content">
          <div className="sq-section-label"><span>02</span> THE PROTOCOL</div>
          <div className="sq-section-heading"><h2>From request<br/> to receipt.</h2><p>Four distinct phases, with the auction and settlement rules enforced by the Stellar program.</p></div>
          <ol className="sq-stage-list">{stages.map(({title,detail},i)=><li key={title}><span className="sq-stage-number">0{i+1}</span><h3>{title}</h3><p>{detail}</p><span aria-hidden="true">→</span></li>)}</ol>
          <Link href="/rfqs/new" className="sq-primary">Create a demo request <span aria-hidden="true">→</span></Link>
        </div>
      </section>
      <section className="sq-content sq-desk">
        <div className="sq-section-label"><span>03</span> THE WORKSPACE</div>
        <div className="sq-section-heading"><h2>One desk.<br/><em>Different roles.</em></h2><p>Trading, making markets and managing risk are separate responsibilities. Try each role from the demo member switcher.</p></div>
        <div className="sq-roles">
          {[
            ["Treasury", "Create an RFQ, watch its phases, review revealed quotes and settle when the conditions are met.", "/terminal", "Trading terminal"],
            ["Dealer", "Commit a price, keep the opening secret safe, reveal on time and monitor collateral.", "/maker", "Maker desk"],
            ["Risk & operations", "Review exposure and reference-price controls, collateral, analytics and technical evidence.", "/risk", "Risk workspace"],
          ].map(([role,description,href,action])=><article key={role}><span className="sq-role-index"><SealMark /></span><h3>{role}</h3><p>{description}</p><Link href={href}>{action} <span aria-hidden="true">→</span></Link></article>)}
        </div>
      </section>
      <section id="evidence" className="sq-evidence">
        <div className="sq-content sq-evidence-grid">
          <div><div className="sq-section-label"><span>04</span> THE EVIDENCE</div><h2>Not just a promise.<br/><em>A confirmed transaction.</em></h2><p>The documented Stellar test network run includes deployment, a three-dealer auction, atomic settlement and refunds. The linked record is test-network evidence, not a production trading claim.</p><Link href="/developers" className="sq-secondary">Read developer evidence <span aria-hidden="true">→</span></Link></div>
          <div className="sq-receipt"><SealMark /><span className="sq-overline">VERIFIED TEST-NETWORK RUN</span><p className="sq-receipt-big">20<span>confirmed transactions</span></p><dl><div><dt>Final state</dt><dd>Settled</dd></div><div><dt>Settlement ledger</dt><dd>6,455,391</dd></div><div><dt>Remaining program balance</dt><dd>0</dd></div></dl><a href="https://stellar.expert/explorer/testnet/tx/e831c914b694c4b49fd836fc398edfdfe004479dd6d3d7f66efa6f8fe5d15ca5" target="_blank" rel="noreferrer">View settlement transaction →</a></div>
        </div>
      </section>
      <section className="sq-content sq-faq" id="faq"><div className="sq-section-label"><span>05</span> GOOD TO KNOW</div><div className="sq-section-heading"><h2>Before you bid.</h2><p>The details that matter when exploring sealed-bid exchange.</p></div><div>{questions.map(([q,a])=><details key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div></section>
      <section className="sq-last"><div className="sq-content"><p className="sq-overline">OPEN YOUR FIRST RFQ</p><h2>Let the bids<br/><em>do the talking.</em></h2><Link className="sq-primary" href="/terminal">Explore SealQuote <span aria-hidden="true">→</span></Link><p className="sq-last-note">A demonstration on Stellar. No real funds required.</p></div><SealMark className="sq-last-mark"/></section>
    </main>
    <footer className="sq-footer"><div className="sq-footer-top"><div><Link href="/" className="sq-wordmark"><SealMark/>SealQuote.</Link><p>Sealed-bid price discovery and atomic settlement for treasury exchange.</p></div><nav aria-label="Footer product"><span>PRODUCT</span><a href="#product">The principle</a><a href="#workflow">The protocol</a><Link href="/terminal">Trading desk</Link></nav><nav aria-label="Footer resources"><span>EXPLORE</span><Link href="/developers">Developers</Link><Link href="/testnet">Test network console</Link><a href="https://github.com/dcablorh/quote">Source code →</a></nav></div><div className="sq-footer-bottom"><span>SealQuote · 2026</span><span>Test network demonstration · not audited for real funds</span><a href="#main">Back to top ↑</a></div></footer>
  </div>
}
