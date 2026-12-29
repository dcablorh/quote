import { describe, expect, it } from "vitest";
import { CIRCLE_STELLAR_TESTNET_USDC, STELLAR_TESTNET_XLM, validateStandardTestnetAssets, testnetAssetName } from "../testnet-assets";
const historical = "CAMGVE4QE24EU2PB5NVHDALABN3MQBWG6VCC3L2IINDLIGMVT5KDNY2Y";
describe("canonical Testnet auction assets", () => {
  it("derives the official Stellar testnet USDC and XLM SAC IDs", () => {
    expect(CIRCLE_STELLAR_TESTNET_USDC).toBe("CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA");
    expect(STELLAR_TESTNET_XLM).toBe("CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC");
  });
  it("accepts the official pair in either direction with USDC collateral", () => {
    expect(() => validateStandardTestnetAssets(STELLAR_TESTNET_XLM, CIRCLE_STELLAR_TESTNET_USDC, CIRCLE_STELLAR_TESTNET_USDC)).not.toThrow();
    expect(() => validateStandardTestnetAssets(CIRCLE_STELLAR_TESTNET_USDC, STELLAR_TESTNET_XLM, CIRCLE_STELLAR_TESTNET_USDC)).not.toThrow();
  });
  it("rejects a lookalike/legacy token in new flows without mislabelling recorded holdings", () => {
    expect(() => validateStandardTestnetAssets(STELLAR_TESTNET_XLM, historical, CIRCLE_STELLAR_TESTNET_USDC)).toThrow();
    expect(() => validateStandardTestnetAssets(STELLAR_TESTNET_XLM, CIRCLE_STELLAR_TESTNET_USDC, historical)).toThrow();
    expect(testnetAssetName(historical)).toBe("Recorded custom / historical token");
    expect(testnetAssetName(CIRCLE_STELLAR_TESTNET_USDC)).toBe("Circle USDC (Testnet)");
  });
});
