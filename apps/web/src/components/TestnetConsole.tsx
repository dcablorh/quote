"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { getAddress, getNetworkDetails, isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";
import { Button, Card, Input, Select } from "@sealquote/ui";
import { rfqNumber } from "@/lib/testnet-input";
import {
  boundedWalletRequest, checkWalletTransactionExpiry, connectTestnetWallet, verifyTestnetWalletIdentity,
  WALLET_ACCOUNT_CHANGED, WALLET_APPROVAL_MS,
} from "@/lib/testnet-wallet-connection";
import {
  CIRCLE_STELLAR_TESTNET_USDC, CIRCLE_STELLAR_TESTNET_USDC_ISSUER, STELLAR_TESTNET_XLM, validateStandardTestnetAssets, testnetAssetName,
  TESTNET_PASSPHRASE, checkTestnetCall, prepareTestnetCall, readTestnetRfq,
  submitTestnetCall, testnetAddress, testnetAmount, testnetCommitment, testnetLedgerTime, testnetMakers, testnetUint,
} from "@sealquote/stellar";

const ACTIONS = {
  open_rfq: "Open RFQ",
  commit: "Commit quote",
  reveal: "Reveal quote",
  finalize: "Select winner",
  publish_price: "Publish reference price",
  settle: "Settle both legs",
  expire: "Expire auction",
  expire_default: "Recover after winner default",
  withdraw_refund: "Release refund",
} as const;
type Action = keyof typeof ACTIONS;
type Rfq = Awaited<ReturnType<typeof readTestnetRfq>>;

const OPEN_GROUPS = [
  {
    title: "Trade terms",
    fields: [
      ["sellToken", "Sell token contract", STELLAR_TESTNET_XLM], ["buyToken", "Buy token contract", CIRCLE_STELLAR_TESTNET_USDC],
      ["sellAmount", "Exact sell units", "1000"], ["minimum", "Minimum net receive units", "100"],
    ],
  },
  {
    title: "Auction windows",
    fields: [
      ["commitSeconds", "Commit window in seconds", "180"], ["revealSeconds", "Reveal window in seconds", "180"],
      ["graceSeconds", "Settlement window in seconds", "300"],
    ],
  },
  {
    title: "Makers and collateral",
    fields: [
      ["makers", "Maker addresses, separated by commas"],
      ["collateral", "Maker collateral units", "100"], ["collateralToken", "Collateral token contract", CIRCLE_STELLAR_TESTNET_USDC],
      ["fee", "Execution fee (bps, fixed at zero)", "0"], ["nonReveal", "Non-reveal penalty (bps)", "1000"], ["default", "Default penalty (bps)", "1000"],
    ],
  },
  {
    title: "Reference price policy",
    fields: [
      ["oracle", "Reference signer address"], ["maxAge", "Maximum price age in seconds", "120"],
      ["deviation", "Maximum deviation (bps)", "500"],
    ],
  },
];

function positiveInteger(value: string, bits: number, allowZero = false) {
  if (!/^\d{1,78}$/.test(value)) throw new Error("Enter whole base units or seconds.");
  const number = BigInt(value);
  if (number >= (1n << BigInt(bits)) || (!allowZero && number === 0n)) {
    throw new Error("A numeric input is outside its permitted range.");
  }
  return number;
}

export function TestnetConsole({ contractId }: { contractId: string }) {
  const [wallet, setWallet] = useState("");
  const [walletStatus, setWalletStatus] = useState("");
  const [walletError, setWalletError] = useState("");
  const [action, setAction] = useState<Action>("open_rfq");
  const [number, setNumber] = useState("1");
  const [rfq, setRfq] = useState<Rfq>();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [hash, setHash] = useState("");
  const [pending, setPending] = useState(false);
  const running = useRef(false);
  const saltInput = useRef<HTMLInputElement>(null);
  const quoteInput = useRef<HTMLInputElement>(null);
  const pendingKey = `sealquote:testnet:pending:${contractId}`;

  useEffect(() => {
    const previous = localStorage.getItem(pendingKey);
    if (previous) {
      setHash(previous);
      setPending(true);
    }
  }, [pendingKey]);

  async function run(work: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    setStatus("");
    try { await work(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "The wallet action failed."); }
    finally { running.current = false; setBusy(false); }
  }

  async function connect() {
    // A cancelled, timed-out or wrong-network switch must not retain an old signer.
    setWallet("");
    setWalletError("");
    try {
      const address = await connectTestnetWallet(
        { isConnected, requestAccess, getNetworkDetails }, TESTNET_PASSPHRASE, setWalletStatus,
      );
      setWallet(address);
    } catch (reason) {
      setWalletError(reason instanceof Error ? reason.message : "The wallet connection failed.");
    } finally {
      setWalletStatus("");
    }
  }

  async function verifyWallet() {
    try {
      await verifyTestnetWalletIdentity({ getAddress, getNetworkDetails }, wallet, TESTNET_PASSPHRASE);
    } catch (reason) {
      if (reason instanceof Error && reason.message === WALLET_ACCOUNT_CHANGED) setWallet("");
      throw reason;
    }
  }

  function receipt(result: NonNullable<Awaited<ReturnType<typeof checkTestnetCall>>>) {
    setPending(false);
    localStorage.removeItem(pendingKey);
    setStatus(`Ledger ${result.ledger} · ${result.feeCharged} stroops · ${result.accepted ? "Confirmed" : "Reveal rejected"}`);
  }

  function newSalt() {
    const bytes = crypto.getRandomValues(new Uint8Array(31));
    const salt = bytes.reduce((value, byte) => (value << 8n) | BigInt(byte), 0n);
    if (saltInput.current) saltInput.current.value = salt.toString();
  }

  function downloadBackup() {
    void run(async () => {
      const receive = positiveInteger(quoteInput.current?.value ?? "", 127);
      const salt = positiveInteger(saltInput.current?.value ?? "", 254);
      const contents = JSON.stringify({
        network: "testnet", contractId, rfq: number, maker: wallet,
        receive: receive.toString(), salt: salt.toString(),
      }, null, 2);
      const url = URL.createObjectURL(new Blob([contents], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "sealquote-private-reveal.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1_000);
      setStatus("Backup downloaded. Store it privately until reveal.");
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(async () => {
      if (pending || localStorage.getItem(pendingKey)) throw new Error("An earlier transaction still needs checking. Use Check transaction before starting another one.");
      await verifyWallet();
      const id = rfqNumber(number);
      const read = (key: string) => String(data.get(key) ?? "").trim();
      const u = (key: string, kind: "u32" | "u64", allowZero = false) =>
        testnetUint(positiveInteger(read(key), Number(kind.slice(1)), allowZero), kind);
      const amount = (key: string) => testnetAmount(positiveInteger(read(key), 127));
      const address = (key: string) => testnetAddress(read(key));
      const current = action === "open_rfq" ? undefined : await readTestnetRfq(contractId, id);
      setRfq(current);
      const args = [testnetUint(id, "u64")];
      let transfer = "";
      switch (action) {
        case "open_rfq":
          validateStandardTestnetAssets(read("sellToken"), read("buyToken"), read("collateralToken"));
          if (positiveInteger(read("fee"), 32, true) !== 0n) throw new Error("New Testnet RFQs require zero execution fees; a fee withdrawal policy has not been configured.");
          args.push(testnetAddress(wallet), address("sellToken"), address("buyToken"), amount("sellAmount"), amount("minimum"),
            amount("collateral"), address("collateralToken"), u("commitSeconds", "u64"), u("revealSeconds", "u64"),
            u("graceSeconds", "u64"), u("fee", "u32", true), u("nonReveal", "u32", true), u("default", "u32", true),
            testnetMakers(read("makers").split(",").map((value) => value.trim())), address("oracle"),
            u("maxAge", "u64"), u("deviation", "u32", true));
          transfer = `Lock ${read("sellAmount")} base units of ${read("sellToken")} in the auction contract.`;
          break;
        case "commit":
        case "reveal": {
          if (!current?.eligible_makers.includes(wallet)) throw new Error("The wallet is outside this RFQ's maker allowlist.");
          const now = await testnetLedgerTime();
          const inWindow = action === "commit" ? now < current.commit_end : now >= current.commit_end && now < current.reveal_end;
          if (current.status !== 0 || !inWindow) throw new Error("The latest ledger is outside this auction window.");
          const receive = positiveInteger(read("receive"), 127);
          const salt = positiveInteger(read("salt"), 254);
          const commitment = testnetCommitment({
            contractId, rfqId: id, maker: wallet, receiveAmount: receive, salt,
            sellToken: current.sell_token, buyToken: current.buy_token, sellAmount: current.sell_amount,
          });
          args.push(testnetAddress(wallet));
          if (action === "commit") {
            if (!data.has("saved")) throw new Error("Save the quote and salt before committing.");
            args.push(testnetUint(commitment, "u256"));
            transfer = `Lock ${current.maker_collateral} base units of ${current.collateral_token} in the auction contract.`;
          } else {
            args.push(testnetAmount(receive), testnetUint(salt, "u256"));
            transfer = `Publish a quote of ${receive} base units of ${current.buy_token} and its salt to Testnet.`;
          }
          break;
        }
        case "publish_price":
          if (current?.oracle !== wallet) throw new Error("Connect the reference signer specified in the RFQ.");
          args.push(amount("price"), u("observed", "u64"));
          break;
        case "settle":
          if (current?.winner !== wallet) throw new Error("Connect the winning maker's wallet to settle.");
          const recordedFee = (current.winner_receive * BigInt(current.fee_bps)) / 10_000n;
          transfer = `Send ${current.winner_receive} base units of ${current.buy_token}; ${current.winner_receive-recordedFee} net goes to ${current.taker}. Receive ${current.sell_amount} base units of ${current.sell_token} plus your collateral refund.`;
          if (recordedFee > 0n) transfer += ` Historical RFQ: ${recordedFee} base units of the buy token are retained by this contract; this version has no fee withdrawal method.`;
          break;
        case "expire_default":
          if (!current?.winner) throw new Error("The RFQ has no recorded winner.");
          args.push(testnetAddress(current.winner));
          break;
        case "withdraw_refund":
          args.push(testnetAddress(wallet));
          break;
      }

      setStatus("Simulating transaction…");
      const prepared = await prepareTestnetCall(wallet, contractId, action, args);
      if (!window.confirm(`${ACTIONS[action]} · RFQ ${number}\n${transfer}\nContract ${contractId}\nTestnet fee bid ${prepared.fee} stroops`)) {
        setStatus("Signing cancelled.");
        return;
      }
      await verifyWallet();
      checkWalletTransactionExpiry(prepared.timeBounds?.maxTime);
      setStatus("Approve the transaction in Freighter / Varial.");
      const signed = await boundedWalletRequest(
        () => signTransaction(prepared.toXDR(), { address: wallet, networkPassphrase: TESTNET_PASSPHRASE }),
        WALLET_APPROVAL_MS,
        "Wallet signing timed out. SealQuote did not submit the transaction. Close any old wallet prompt and review again.",
      );
      if (signed.error || signed.signerAddress !== wallet) throw new Error("Freighter did not sign with the connected wallet.");
      await verifyWallet();
      checkWalletTransactionExpiry(prepared.timeBounds?.maxTime);
      setStatus("Waiting for ledger confirmation…");
      let attempted = false;
      try {
        receipt(await submitTestnetCall(prepared, signed.signedTxXdr, (nextHash) => {
          attempted = true;
          setHash(nextHash);
          setPending(true);
          localStorage.setItem(pendingKey, nextHash);
        }));
      } catch (reason) {
        if (!attempted || (reason instanceof Error && reason.message === "The ledger recorded a failed transaction.")) throw reason;
        setStatus("");
        throw new Error("The result of this transaction is not known yet. It may have been sent to Stellar. Use Check transaction to see the result before starting another one.");
      }
    });
  }

  return (
    <div className="grid items-start gap-6 min-[1380px]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card title="Wallet transaction">
        <p className="break-all text-sm text-[var(--muted)]">Contract {contractId}</p>
        <div className="my-4">
          <Button type="button" disabled={busy} onClick={() => void run(connect)}>{wallet ? "Switch wallet" : "Connect Freighter / Varial"}</Button>
          {walletStatus && <p role="status" className="mt-2 text-sm">{walletStatus}</p>}
          {walletError && <p role="alert" className="mt-2 text-sm text-[var(--negative)]">{walletError}</p>}
          {wallet && <p className="mono mt-2 break-all text-sm">{wallet}</p>}
        </div>
        <form onSubmit={submit} className="space-y-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2">RFQ number<Input value={number} inputMode="numeric" disabled={busy} onChange={(event) => { setNumber(event.target.value); setRfq(undefined); setError(""); setStatus(""); }} required /></label>
            <label className="grid gap-2">Action<Select aria-label="Transaction action" value={action} disabled={busy} onChange={(event) => setAction(event.target.value as Action)}>
              {Object.entries(ACTIONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </Select></label>
          </div>
          <div key={action === "commit" || action === "reveal" ? `${action}:${number}` : action} className="grid gap-4 sm:grid-cols-2">
            {action === "open_rfq" && OPEN_GROUPS.map(({ title, fields }) => (
              <fieldset key={title} className="min-w-0 rounded-xl border border-[var(--border)] p-4 sm:col-span-2 sm:p-5">
                <legend className="px-2 font-semibold">{title}</legend>
                {title === "Trade terms" && <p className="mb-3 text-sm text-[var(--muted)]">New requests standardize on XLM and official Circle Testnet USDC. Reverse the two contract IDs for the opposite direction. On this page, enter whole numbers in the smallest units: 10,000,000 means 1 token, and 1 means 0.0000001 token. This differs from the main demo form, where you enter normal token amounts. Earlier requests keep the tokens they originally used.</p>}
                {title === "Makers and collateral" && <p className="mb-3 text-sm text-[var(--muted)]">Official Circle Testnet USDC collateral; new auctions have zero execution fees until the recipient and withdrawal policy is defined. Each wallet holding USDC needs its issuer trustline: <span className="break-all mono">{CIRCLE_STELLAR_TESTNET_USDC_ISSUER}</span>.</p>}
                <div className="grid gap-4 sm:grid-cols-2">
                  {fields.map(([name, label, value]) => (
                    <label key={name} className="grid min-w-0 gap-2">{label}<Input name={name} defaultValue={value} readOnly={name === "fee"} required /></label>
                  ))}
                </div>
              </fieldset>
            ))}
            {(action === "commit" || action === "reveal") && <>
              <label className="grid gap-2">Quoted receive (buy base units)<Input ref={quoteInput} name="receive" inputMode="numeric" required /></label>
              <label className="grid gap-2">Salt<Input ref={saltInput} id="testnet-salt" name="salt" type="password" autoComplete="off" required /></label>
              {action === "commit" && <>
                <div className="flex flex-wrap gap-2"><Button type="button" onClick={newSalt}>Generate salt</Button><Button type="button" onClick={downloadBackup}>Download backup</Button></div>
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="saved" required /> I saved the quote and salt in my private backup.</label>
                <p className="text-sm text-[var(--muted)] sm:col-span-2">Save both values before signing. Keep them private until reveal. The console does not retain them after closing the page.</p>
              </>}
            </>}
            {action === "publish_price" && <>
              <label className="grid gap-2">Buy base units per 10⁷ sell base units<Input name="price" inputMode="numeric" required /></label>
              <label className="grid gap-2">Observation timestamp (Unix seconds)<Input name="observed" inputMode="numeric" required /></label>
            </>}
          </div>
          <Button type="submit" variant="primary" disabled={!wallet || busy || pending}>Review transaction</Button>
        </form>
      </Card>
      <Card title="Ledger evidence">
        <div className="space-y-3">
          <Button type="button" disabled={busy} onClick={() => void run(async () => {
            setRfq(undefined);
            const id = rfqNumber(number);
            setStatus(`Reading RFQ #${id} from Stellar Testnet…`);
            setRfq(await readTestnetRfq(contractId, id));
            setStatus("");

          })}>Read RFQ</Button>
          {rfq && <dl className="grid gap-2 text-sm">
            {([["Sell asset", rfq.sell_token], ["Buy asset", rfq.buy_token], ["Collateral asset", rfq.collateral_token]] as const).map(([label, address]) => <div key={label}><dt className="text-[var(--muted)]">{label} · {testnetAssetName(address)}</dt><dd className="break-all mono">{address}</dd></div>)}
            <div>Stored status · {["Open", "Finalized", "Settled", "Expired", "Defaulted", "Closed"][rfq.status] ?? rfq.status}</div>
            <div>Recorded execution fee · {rfq.fee_bps} bps</div>
            {rfq.fee_bps > 0 && <p className="text-[var(--muted)]">Historical nonzero execution fees remain part of this request. This deployed contract retains the fee and has no fee withdrawal method.</p>}
            <div>Minimum receive · {String(rfq.min_receive)} base units</div>
            {([["Commit closes", rfq.commit_end], ["Reveal closes", rfq.reveal_end], ["Grace ends", rfq.grace_end]] as const).map(([label, timestamp]) =>
              <div key={label}><dt className="text-[var(--muted)]">{label}</dt><dd>{new Date(Number(timestamp) * 1000).toISOString()}</dd></div>
            )}
            {rfq.winner && <div className="break-all">Winner · {rfq.winner}</div>}
          </dl>}
          <p role="status">{status}</p>
          {error && <p role="alert" className="text-[var(--negative)]">{error}</p>}
          {hash && <p className="mono break-all text-sm">{hash}</p>}
          {pending && <Button type="button" disabled={busy} onClick={() => void run(async () => {
            try {
              const result = await checkTestnetCall(hash);
              if (result) receipt(result);
              else setStatus("The ledger outcome is still unknown.");
            } catch (reason) {
              if (reason instanceof Error && reason.message === "The ledger recorded a failed transaction.") {
                setPending(false);
                localStorage.removeItem(pendingKey);
              }
              throw reason;
            }
          })}>Check transaction</Button>}
        </div>
      </Card>
    </div>
  );
}
