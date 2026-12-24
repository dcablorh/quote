export type AssetId = string; // "native" or "CODE:ISSUER" (issuer omitted for test issuers in local-sim)

export interface AssetInfo {
  id: AssetId;
  code: string;
  issuer: string | null;
  decimals: number;
  label: string;
}

export const NATIVE_ASSET: AssetInfo = {
  id: "native",
  code: "XLM",
  issuer: null,
  decimals: 7,
  label: "Stellar Lumens (XLM)",
};

export function assetFromCode(code: string, issuer: string | null): AssetInfo {
  const upper = code.toUpperCase();
  if (upper === "XLM" && !issuer) return NATIVE_ASSET;
  return {
    id: issuer ? `${upper}:${issuer}` : upper,
    code: upper,
    issuer,
    decimals: 7,
    label: issuer ? `${upper} (${issuer.slice(0, 6)}…${issuer.slice(-4)})` : upper,
  };
}

export function isValidAssetId(id: string): boolean {
  if (id === "native") return true;
  return /^[A-Z0-9]{1,12}(:[A-Z0-9]{1,56})?$/.test(id);
}
