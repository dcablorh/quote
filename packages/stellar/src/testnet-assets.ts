import { Asset, Networks } from "@stellar/stellar-sdk";

/** Official Circle Stellar Testnet asset; never use the mainnet issuer here.
 * Source: https://developers.circle.com/stablecoins/usdc-contract-addresses (Testnet). */
export const CIRCLE_STELLAR_TESTNET_USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
export const CIRCLE_STELLAR_TESTNET_USDC = new Asset("USDC", CIRCLE_STELLAR_TESTNET_USDC_ISSUER).contractId(Networks.TESTNET);
export const STELLAR_TESTNET_XLM = Asset.native().contractId(Networks.TESTNET);

/** Standard new user-facing auctions use the canonical XLM/USDC pair in either direction and USDC collateral.
 * Existing requests use their own recorded tokens; do not re-identify legacy or custom assets. */
export function validateStandardTestnetAssets(sell: string, buy: string, collateral: string) {
  if (!(sell === STELLAR_TESTNET_XLM && buy === CIRCLE_STELLAR_TESTNET_USDC ||
        sell === CIRCLE_STELLAR_TESTNET_USDC && buy === STELLAR_TESTNET_XLM)) {
    throw new Error("Choose the official Stellar Testnet XLM and Circle USDC pair, in either direction.");
  }
  if (collateral !== CIRCLE_STELLAR_TESTNET_USDC) {
    throw new Error("New auctions require official Circle Testnet USDC collateral.");
  }
}

export function testnetAssetName(contractId: string) {
  if (contractId === CIRCLE_STELLAR_TESTNET_USDC) return "Circle USDC (Testnet)";
  if (contractId === STELLAR_TESTNET_XLM) return "XLM (Testnet)";
  return "Recorded custom / historical token";
}
