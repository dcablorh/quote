
import { formatAmount } from "@sealquote/domain";
import { assetLabel, formatUnits } from "./format";

/** Every amount here is an integer in the smallest units of the asset. */
export interface RiskAmounts {
  locked: string;
  makerCollateralLocked?: string;
  limitBaseUnits: string | null;
  remainingUnits: string | null;
}

/** One display format for limits, locked amounts and remaining amounts. */
export function formatRiskAmount(units: string | bigint | null | undefined, assetId?: string, empty = "—"): string {
  if (units === null || units === undefined) return empty;
  const text = formatUnits(units);
  return assetId ? text + " " + assetLabel(assetId) : text;
}

/** Plain decimal text for editing a saved limit, without thousands separators. */
export function riskAmountInput(units: string | null | undefined): string {
  return units === null || units === undefined ? "" : formatAmount(BigInt(units));
}

export function displayRisk(risk: RiskAmounts, assetId?: string) {
  return {
    locked: formatRiskAmount(risk.locked, assetId),
    makerCollateralLocked: formatRiskAmount(risk.makerCollateralLocked ?? "0", assetId),
    limit: formatRiskAmount(risk.limitBaseUnits, assetId, "No limit"),
    remaining: formatRiskAmount(risk.remainingUnits, assetId, "No configured limit"),
  };
}

/** The most this account can sell now: the smaller of its available balance and remaining limit. */
export function maxSellUnits(balance: string, remaining: string | null | undefined): bigint {
  const available = BigInt(balance);
  if (remaining === null || remaining === undefined) return available;
  const r = BigInt(remaining);
  return available < r ? available : r;
}
