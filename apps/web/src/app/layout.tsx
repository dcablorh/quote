import { withRequestState } from "@/server/request-state";
import type { Metadata } from "next";
import "./globals.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/inter-tight";
import { AppShell } from "@/components/AppShell";
import { loadViewState, ledgerNow } from "@/server/store";
import { currentActor, pageActor } from "@/server/http";

export const metadata: Metadata = {
  title: "SealQuote — sealed-bid FX settlement",
  description: "Fixed-size sealed-bid RFQ and atomic settlement on Stellar.",
};

async function RootLayout({ children }: { children: React.ReactNode }) {
  const state = loadViewState();
  const authenticated = await currentActor();
  const actor = authenticated ?? await pageActor();
  const members = state.members.map((m) => ({
    id: m.id,
    name: m.name,
    role: m.role,
    orgName: state.orgs.find((o) => o.id === m.orgId)?.name ?? m.orgId,
  }));
  const network = {
    network: state.ledger.network,
    contractId: state.ledger.contractId,
    now: ledgerNow(state),
    isLocalSim: state.ledger.network === "local-sim",
  };
  return (
    <html lang="en" data-theme="light">
      <body>
        <AppShell
          actor={actor ? { memberId: actor.member.id, name: actor.member.name, role: actor.role, orgId: actor.orgId, title: actor.member.title } : null}
          members={members}
          sessionReady={Boolean(authenticated)}
          network={network}
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}

export default function RootLayoutWithState(...args: Parameters<typeof RootLayout>) {
  return withRequestState(false, () => RootLayout(...args));
}
