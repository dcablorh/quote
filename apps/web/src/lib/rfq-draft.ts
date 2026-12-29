import { parseAmount, rfqTicketSchema, type RfqTicket } from "@sealquote/domain";
import { assetLabel, formatUnits } from "./format";
import { formatRiskAmount, type RiskAmounts } from "./risk-format";

const INTEGER_BOUNDS = {
  commitWindowSeconds: [30, 3600, "Commit window"],
  revealWindowSeconds: [30, 3600, "Reveal window"],
  graceWindowSeconds: [10, 3600, "Grace window"],
  nonRevealPenaltyBps: [0, 5000, "Non-reveal penalty"],
  winnerDefaultPenaltyBps: [0, 5000, "Winner default penalty"],
  feeBps: [0, 500, "Execution fee"],
  oracleMaxAgeSeconds: [10, 3600, "Max reference age"],
  oracleMaxDeviationBps: [1, 5000, "Max deviation"],
} as const;
type IntegerField = keyof typeof INTEGER_BOUNDS;
export type Draft = Omit<RfqTicket, IntegerField | "referencePrice"> & Record<IntegerField, string>;
export type AssetOption = { id: string; label: string; balance: string; riskRemaining?: string | null; risk?: RiskAmounts };
export type MakerOption = { accountId: string; name: string; orgName: string };

export function initialRfqDraft(makers: MakerOption[]): Draft {
  return {
    sellAssetId: "native", buyAssetId: "USDC:LOCALSIM", sellAmount: "1000", minReceive: "990",
    eligibleMakerIds: makers.slice(0, 3).map((maker) => maker.accountId),
    commitWindowSeconds: "300", revealWindowSeconds: "300", graceWindowSeconds: "300",
    makerCollateral: "100", makerCollateralAssetId: "USDC:LOCALSIM",
    nonRevealPenaltyBps: "500", winnerDefaultPenaltyBps: "1000", feeBps: "10",
    oracleMaxAgeSeconds: "300", oracleMaxDeviationBps: "150",
  };
}
export function validateRfqDraft(draft: Draft, assets: AssetOption[], makers: MakerOption[]) {
  const errors: Record<string, string> = {};
  const integers = {} as Record<IntegerField, number>;
  for (const field of Object.keys(INTEGER_BOUNDS) as IntegerField[]) {
    const [min, max, label] = INTEGER_BOUNDS[field];
    const value = /^\d+$/.test(draft[field]) ? Number(draft[field]) : NaN;
    integers[field] = value;
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      errors[field] = `${label} must be a whole number from ${min} to ${max}.`;
    }
  }
  let sellUnits: bigint | null = null;
  for (const field of ["sellAmount", "minReceive", "makerCollateral"] as const) {
    try {
      if (!/^\d+(\.\d{1,7})?$/.test(draft[field]) || draft[field].length > 40) throw new Error("invalid amount");
      const units = parseAmount(draft[field]);
      if (field === "sellAmount") sellUnits = units;
    } catch {
      errors[field] = "Enter a positive token amount with at most 7 decimal places.";
    }
  }
  const sell = assets.find((asset) => asset.id === draft.sellAssetId);
  if (!sell) errors.sellAssetId = "Select an available sell asset.";
  if (!assets.some((asset) => asset.id === draft.buyAssetId)) errors.buyAssetId = "Select an available buy asset.";
  if (!assets.some((asset) => asset.id === draft.makerCollateralAssetId)) errors.makerCollateralAssetId = "Select an available collateral asset.";
  if (draft.sellAssetId === draft.buyAssetId) errors.buyAssetId = "Buy asset must differ from sell asset.";
  if (sell && sellUnits !== null) {
    if (sellUnits > BigInt(sell.balance)) errors.sellAmount = `Only ${formatUnits(sell.balance)} ${assetLabel(sell.id)} is available.`;
    else if (sell.riskRemaining != null && sellUnits > BigInt(sell.riskRemaining)) {
      errors.sellAmount = `This is more than the remaining limit. You can sell at most ${formatRiskAmount(sell.riskRemaining, sell.id)} of this money right now.`;
    }
  }
  const allowedMakers = new Set(makers.map((maker) => maker.accountId));
  if (draft.eligibleMakerIds.length < 1 || draft.eligibleMakerIds.length > 10) errors.makers = "Select one to ten eligible makers.";
  else if (new Set(draft.eligibleMakerIds).size !== draft.eligibleMakerIds.length || draft.eligibleMakerIds.some((id) => !allowedMakers.has(id))) {
    errors.makers = "Select unique, currently approved makers.";
  }
  const parsed = rfqTicketSchema.safeParse({ ...draft, ...integers });
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] === "eligibleMakerIds" ? "makers" : String(issue.path[0] ?? "ticket");
      errors[field] ??= issue.message;
    }
  }
  return Object.keys(errors).length === 0 && parsed.success
    ? { errors, ticket: parsed.data }
    : { errors, ticket: null };
}

/** Only restore recognized form fields from session storage. Invalid *draft*
 * inputs are preserved for correction; the full shared schema is rechecked
 * before reviewing and submitting. Stale maker IDs are rejected before review.
 */
export function restoreRfqDraft(value: unknown, initial: Draft): Draft | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const fields = Object.keys(initial) as (keyof Draft)[];
  for (const field of fields) {
    if (field === "eligibleMakerIds") {
      const ids = input[field];
      if (!Array.isArray(ids) || ids.length > 100 || !ids.every((id) => typeof id === "string" && id.length <= 128)) return null;
    } else if (typeof input[field] !== "string" || input[field].length > 256) return null;
  }
  return Object.fromEntries(fields.map((field) => [field, input[field]])) as Draft;
}
