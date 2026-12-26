"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge, Button, Select } from "@sealquote/ui";

interface ActorInfo {
  memberId: string;
  name: string;
  role: string;
  orgId: string;
  title: string;
}

interface MemberOption {
  id: string;
  name: string;
  role: string;
  orgName: string;
}

const NAV = [
  { href: "/terminal", label: "Terminal" },
  { href: "/rfqs/new", label: "New RFQ" },
  { href: "/maker", label: "Maker desk" },
  { href: "/collateral", label: "Collateral" },
  { href: "/risk", label: "Risk" },
  { href: "/analytics", label: "Analytics" },
  { href: "/settings", label: "Settings" },
  { href: "/developers", label: "Developers" },
  { href: "/testnet", label: "Testnet console" },
];

export function AppShell({
  actor,
  members,
  network,
  children,
}: {
  actor: ActorInfo | null;
  members: MemberOption[];
  network: { network: string; contractId: string; now: number; isLocalSim: boolean };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isTestnet = pathname === "/testnet";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [memberError, setMemberError] = useState("");
  const [now, setNow] = useState(network.now);
  const [theme, setTheme] = useState<"dark" | "light">("light");

  useEffect(() => {
    const t = setInterval(() => setNow((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const preference = localStorage.getItem("sealquote:theme");
    if (preference === "dark" || preference === "light") {
      setTheme(preference);
      document.documentElement.dataset.theme = preference;
    }
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("sealquote:theme", next);
    setTheme(next);
  }

  function closeMenu() {
    setDrawerOpen(false);
    document.getElementById("mobile-menu-toggle")?.focus();
  }

  async function switchMember(memberId: string) {
    setSwitching(true);
    setMemberError("");
    try {
      const result = await fetch("/api/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ memberId }),
      });
      if (!result.ok) throw new Error("Switch failed");
      window.location.reload();
    } catch {
      setMemberError("Could not switch demo members. Try again.");
      setSwitching(false);
    }
  }

  if (pathname === "/") return <>{children}</>;

  const nav = (
    <nav aria-label="Primary" className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active = pathname === item.href || (item.href !== "/terminal" && pathname?.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setDrawerOpen(false)}
            aria-current={active ? "page" : undefined}
            className={`tap-target flex items-center rounded-lg px-3 py-2 text-sm transition-colors duration-150 ${
              active ? "app-nav-active font-semibold text-[var(--ink)]" : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <div className="mx-auto flex max-w-[1440px]">
        <aside className="hidden w-[232px] shrink-0 border-r border-[var(--border)] bg-[var(--surface-2)] p-4 lg:flex lg:min-h-screen lg:flex-col">
          <Link href="/" className="mb-6 block px-2">
            <span className="text-lg font-semibold tracking-tight">SealQuote</span>
            <span className="block text-[13px] leading-[18px] text-[var(--muted)]">Sealed-bid settlement</span>
          </Link>
          {nav}
          <div className="mt-auto pt-4">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-[13px] leading-[18px]">
              <p className="font-medium text-[var(--ink)]">{isTestnet ? "Stellar Testnet console" : network.network === "local-sim" ? "Local simulation" : "Stellar testnet"}</p>
              <p className="mt-1 text-[var(--muted)]">
                {isTestnet ? "Wallet-signed transactions use Testnet funds." : network.network === "local-sim"
                  ? "Simulated ledger. No Stellar transactions are submitted."
                  : "Testnet funds only. Not for production."}
              </p>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]">
            <div className="flex flex-wrap items-center gap-2 px-4 py-2">
              <Button
                variant="ghost"
                id="mobile-menu-toggle"
                className="lg:hidden"
                aria-expanded={drawerOpen}
                aria-controls="mobile-nav"
                onKeyDown={(event) => { if (event.key === "Escape" && drawerOpen) closeMenu(); }}
                onClick={() => setDrawerOpen((v) => !v)}
              >
                Menu
              </Button>
              <Badge tone={network.isLocalSim && !isTestnet ? "warning" : "accent"}>
                {network.isLocalSim && !isTestnet ? "LOCAL-SIM · simulated" : "TESTNET · test funds"}
              </Badge>
              {!isTestnet && <span className="mono hidden text-[13px] text-[var(--muted)] sm:inline" aria-label="Ledger time">
                {new Date(now * 1000).toISOString().replace("T", " ").slice(0, 19)} UTC
              </span>}
              <div className="ml-auto flex items-center gap-2">
                <Button variant="ghost" onClick={toggleTheme} aria-label="Toggle color theme">
                  {theme === "dark" ? "Light" : "Dark"}
                </Button>
                {!isTestnet && <>
                <label className="sr-only" htmlFor="member-switch">
                  Active demo member
                </label>
                <Select
                  id="member-switch"
                  className="w-auto max-w-[230px]"
                  value={actor?.memberId ?? ""}
                  disabled={switching}
                  onChange={(e) => switchMember(e.target.value)}
                  aria-label="Switch demo member"
                >
                  <option value="" disabled>
                    Select member
                  </option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.orgName} ({m.role})
                    </option>
                  ))}
                </Select>
                </>}
              </div>
            </div>
            {memberError && <p className="px-4 pb-2 text-sm text-[var(--negative)]" role="alert">{memberError}</p>}
            <div id="mobile-nav" hidden={!drawerOpen} className="border-t border-[var(--border)] p-3 lg:hidden"
              onKeyDown={(event) => { if (event.key === "Escape") closeMenu(); }}>
              {nav}
            </div>
          </header>
          <main id="main" className="flex-1 p-4 md:p-6">
            {!actor && !isTestnet ? (
              <div className="mx-auto max-w-xl rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
                <h1 className="text-2xl font-semibold leading-8">Choose a demo member</h1>
                <p className="mt-2 text-sm text-[var(--muted)]">
                  SealQuote uses a seeded demo directory. Select a member in the top bar to act as a treasury trader, risk officer or maker.
                  This is not production authentication.
                </p>
              </div>
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
