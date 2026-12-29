"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge, Button, Select } from "@sealquote/ui";
import { can, type Role, type Permission } from "@sealquote/domain";
import { SealMark } from "./SealMark";

interface ActorInfo {
  memberId: string;
  name: string;
  role: Role;
  orgId: string;
  title: string;
}

interface MemberOption {
  id: string;
  name: string;
  role: string;
  orgName: string;
}

const ICON_PATHS: Record<string, string> = {
  "/terminal": "M3 4h18v16H3z M3 9h18 M9 9v11",
  "/rfqs/new": "M5 3h10l4 4v14H5z M14 3v5h5 M12 12v6 M9 15h6",
  "/maker": "M3 8l9-5 9 5v8l-9 5-9-5z M3 8l9 5 9-5 M12 13v8",
  "/collateral": "M4 7h16v13H4z M7 7V4h10v3 M8 12h8 M10 16h4",
  "/risk": "M12 3l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z M12 8v5 M12 16h.01",
  "/analytics": "M4 20V4 M4 20h17 M8 16v-5 M13 16V7 M18 16v-3",
  "/settings": "M12 3v4 M12 17v4 M3 12h4 M17 12h4 M6 6l3 3 M15 15l3 3 M6 18l3-3 M15 9l3-3 M9 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0",
  "/developers": "M8 6l-5 6 5 6 M16 6l5 6-5 6 M14 4l-4 16",
  "/testnet": "M8 3h8 M10 3v6l-6 9a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-9V3 M7 15h10",
};
function NavIcon({ path }: { path: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"><path d={ICON_PATHS[path]} /></svg>;
}

const NAV: {href:string;label:string;permission?:Permission}[] = [
  { href: "/terminal", label: "Terminal" },
  { href: "/rfqs/new", label: "New RFQ", permission: "rfq:create" },
  { href: "/maker", label: "Maker desk", permission: "rfq:commit" },
  { href: "/collateral", label: "Collateral" },
  { href: "/risk", label: "Risk" },
  { href: "/analytics", label: "Analytics", permission: "analytics:read" },
  { href: "/settings", label: "Settings" },
  { href: "/developers", label: "Developers" },
  { href: "/testnet", label: "Testnet console" },
];

export function AppShell({
  actor,
  members,
  network,
  children,
  sessionReady,
}: {
  actor: ActorInfo | null;
  members: MemberOption[];
  network: { network: string; contractId: string; now: number; isLocalSim: boolean };
  children: React.ReactNode;
  sessionReady:boolean;
}) {
  const pathname = usePathname();
  const isTestnet = pathname === "/testnet";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [compact, setCompact] = useState(false);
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
    setCompact(localStorage.getItem("sealquote:compact-nav") === "true");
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

  function toggleNav() {
    const next = !compact;
    setCompact(next);
    localStorage.setItem("sealquote:compact-nav", String(next));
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
      // Other tabs share this demo session cookie. Notify them immediately so stale
      // actor UI cannot be mistaken for the newly selected role.
      try { localStorage.setItem("sealquote:session-change", `${memberId}:${Date.now()}`); } catch {}
      window.location.reload();
    } catch {
      setMemberError("Could not switch demo members. Try again.");
      setSwitching(false);
    }
  }

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === "sealquote:session-change" && !["/testnet", "/"].includes(window.location.pathname)) window.location.reload();
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  if (pathname === "/") return <>{children}</>;

  const nav = (
    <nav aria-label="Primary" className="flex flex-col gap-1">
      {NAV.filter((item) => !item.permission || Boolean(actor && can(actor.role, item.permission))).map((item) => {
        const active = pathname === item.href || (item.href === "/terminal" && Boolean(pathname?.startsWith("/rfqs/")) && pathname!=="/rfqs/new") || (item.href !== "/terminal" && pathname?.startsWith(`${item.href}/`));
        const group=item.href==="/terminal"?"Trading desk":item.href==="/collateral"?"Operations":item.href==="/developers"?"Protocol":null;
        return (
          <div key={item.href}>{group?<p className="sq-nav-group">{group}</p>:null}<Link
            href={item.href}
            onClick={() => setDrawerOpen(false)}
            aria-current={active ? "page" : undefined}
            aria-label={item.label}
            title={item.label}
            className={`sq-nav-link tap-target flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150 ${
              active ? "app-nav-active font-semibold text-[var(--ink)]" : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            <NavIcon path={item.href}/><span className="sq-nav-label">{item.label}</span>
          </Link></div>
        );
      })}
    </nav>
  );

  return (
    <div className={`sq-workspace min-h-screen ${compact ? "sq-nav-compact" : ""}`}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <div className="mx-auto flex max-w-[1440px]">
        <aside className="sq-sidebar hidden shrink-0 border-r border-[var(--border)] bg-[var(--surface-2)] p-3 lg:flex lg:min-h-screen lg:flex-col">
          <Link href="/" aria-label="SealQuote home" title="SealQuote home" className="sq-sidebar-brand mb-5 flex items-center gap-3 px-2">
            <SealMark/><span className="sq-nav-label"><span className="text-lg font-extrabold tracking-tight">SealQuote.</span><span className="block text-[11px] text-[var(--muted)]">Trading workspace</span></span>
          </Link>
          <button type="button" className="sq-sidebar-toggle tap-target" onClick={toggleNav} aria-label={compact ? "Expand navigation" : "Collapse navigation"} aria-pressed={compact} title={compact ? "Expand navigation" : "Collapse navigation"}><span aria-hidden="true">{compact ? "→" : "←"}</span><span className="sq-nav-label">Collapse navigation</span></button>
          {nav}
          <div className="sq-sidebar-note mt-auto pt-4">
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
          <header className="sq-workspace-header sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]">
            <div className="sq-header-row flex flex-wrap items-center gap-2 px-4 py-2">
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
              <div className="sq-header-actions ml-auto flex min-w-0 items-center gap-2">
                <Button variant="ghost" onClick={toggleTheme} aria-label="Toggle color theme">
                  {theme === "dark" ? "Light" : "Dark"}
                </Button>
                {!isTestnet && <>
                <label className="sr-only" htmlFor="member-switch">
                  Active demo member
                </label>
                <Select
                  id="member-switch"
                  className="sq-member-select w-auto max-w-[230px]"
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
                      {m.name} · {m.role} — {m.orgName}
                    </option>
                  ))}
                </Select>
                </>}
              </div>
            </div>
            {!sessionReady && actor && !isTestnet && <div className="sq-session-activation"><span>Previewing {actor.role} · Activate this seeded demo identity before making simulated changes.</span><Button variant="primary" loading={switching} onClick={()=>switchMember(actor.memberId)}>Activate demo role</Button></div>}
            {memberError && <p className="px-4 pb-2 text-sm text-[var(--negative)]" role="alert">{memberError}</p>}
            <div id="mobile-nav" hidden={!drawerOpen} className="border-t border-[var(--border)] p-3 lg:hidden"
              onKeyDown={(event) => { if (event.key === "Escape") closeMenu(); }}>
              {nav}
            </div>
          </header>
          <main id="main" className="sq-workspace-main min-w-0 flex-1 p-4 md:p-6">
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
