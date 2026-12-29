import { afterEach, describe, expect, it, vi } from "vitest";
import {
  boundedWalletRequest, checkWalletTransactionExpiry, connectTestnetWallet, verifyTestnetWalletIdentity, verifyTestnetWalletNetwork,
  WALLET_ACCOUNT_CHANGED,
  WALLET_APPROVAL_MS, WALLET_DETECTION_MS, WALLET_NETWORK_MS,
} from "../testnet-wallet-connection";

const passphrase = "Test SDF Network ; September 2015";
const never = <T>() => new Promise<T>(() => {});
const makeApi = () => ({
  isConnected: vi.fn(async () => ({isConnected: true})),
  requestAccess: vi.fn(async () => ({address: "QA-maker"})),
  getNetworkDetails: vi.fn(async () => ({networkPassphrase: passphrase})),
});
afterEach(() => vi.useRealTimers());

describe("bounded Testnet wallet connection", () => {
  it("fails promptly without an installed extension and never requests access", async () => {
    const api = makeApi();
    api.isConnected.mockResolvedValue({isConnected: false});
    await expect(connectTestnetWallet(api, passphrase, vi.fn())).rejects.toThrow("Install or unlock");
    expect(api.requestAccess).not.toHaveBeenCalled();
    expect(api.getNetworkDetails).not.toHaveBeenCalled();
  });
  it("recovers when extension detection never answers", async () => {
    vi.useFakeTimers();
    const api = makeApi();
    api.isConnected.mockImplementation(() => never());
    const result = expect(connectTestnetWallet(api, passphrase, vi.fn())).rejects.toThrow("Install or unlock");
    await vi.advanceTimersByTimeAsync(WALLET_DETECTION_MS);
    await result;
    expect(api.requestAccess).not.toHaveBeenCalled();
  });
  it("reports the staged connection and returns only a Testnet-checked address", async () => {
    const api = makeApi(); const status = vi.fn();
    await expect(connectTestnetWallet(api, passphrase, status)).resolves.toBe("QA-maker");
    expect(status.mock.calls.map(([message]) => message)).toEqual([
      "Checking for Freighter / Varial…", "Approve account access in your wallet.", "Checking the wallet network…",
    ]);
  });
  it("rejects a denied or empty account without querying the network", async () => {
    const api = makeApi();
    api.requestAccess.mockResolvedValue({address:""});
    await expect(connectTestnetWallet(api, passphrase, vi.fn())).rejects.toThrow("approve account access");
    expect(api.getNetworkDetails).not.toHaveBeenCalled();
  });
  it("rejects a wrong network instead of retaining an address", async () => {
    const api = makeApi();
    api.getNetworkDetails.mockResolvedValue({networkPassphrase:"Public Global Stellar Network ; September 2015"});
    await expect(connectTestnetWallet(api, passphrase, vi.fn())).rejects.toThrow("Stellar Testnet");
  });
  it("times out pending permission and ignores late access results", async () => {
    vi.useFakeTimers();
    const api = makeApi(); let finish!: (value: {address:string}) => void;
    api.requestAccess.mockImplementation(() => new Promise(resolve => {finish=resolve;}));
    const result = expect(connectTestnetWallet(api, passphrase, vi.fn())).rejects.toThrow("approval timed out");
    await vi.advanceTimersByTimeAsync(WALLET_APPROVAL_MS);
    await result;
    finish({address:"late"});
    await Promise.resolve();
    expect(api.getNetworkDetails).not.toHaveBeenCalled();
  });
  it("bounds independently repeated network verification", async () => {
    vi.useFakeTimers();
    const result=expect(verifyTestnetWalletNetwork(() => never(),passphrase)).rejects.toThrow("did not report its network");
    await vi.advanceTimersByTimeAsync(WALLET_NETWORK_MS);
    await result;
  });
  it("does not return a late signature for submission and clears fast-path timers", async () => {
    vi.useFakeTimers();
    const fast = await boundedWalletRequest(async () => "signed", WALLET_APPROVAL_MS, "timeout");
    expect(fast).toBe("signed");
    expect(vi.getTimerCount()).toBe(0);
    let finish!: (value:string) => void;
    const request=()=>new Promise<string>(resolve=>{finish=resolve;});
    const submit=vi.fn();
    const result=expect(boundedWalletRequest(request, WALLET_APPROVAL_MS, "timeout").then(submit)).rejects.toThrow("timeout");
    await vi.advanceTimersByTimeAsync(WALLET_APPROVAL_MS);
    await result;
    finish("late signature");
    await Promise.resolve();
    expect(submit).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("wallet checks before sending a Testnet transaction", () => {
  it("accepts the same account on Testnet", async () => {
    const api={...makeApi(),getAddress:vi.fn(async()=>({address:"QA-maker"}))};
    await expect(verifyTestnetWalletIdentity(api,"QA-maker",passphrase)).resolves.toBeUndefined();
  });
  it("stops when the active account changed", async () => {
    const api={...makeApi(),getAddress:vi.fn(async()=>({address:"QA-other"}))};
    await expect(verifyTestnetWalletIdentity(api,"QA-maker",passphrase)).rejects.toThrow(WALLET_ACCOUNT_CHANGED);
  });
  it("stops when the active network changed", async () => {
    const api={...makeApi(),getAddress:vi.fn(async()=>({address:"QA-maker"}))};
    api.getNetworkDetails.mockResolvedValue({networkPassphrase:"Public Global Stellar Network ; September 2015"});
    await expect(verifyTestnetWalletIdentity(api,"QA-maker",passphrase)).rejects.toThrow("Switch Freighter");
  });
  it("stops when the account check never answers", async () => {
    vi.useFakeTimers();
    const api={...makeApi(),getAddress:vi.fn(()=>never<{address:string}>())};
    const result=expect(verifyTestnetWalletIdentity(api,"QA-maker",passphrase)).rejects.toThrow("This transaction was not sent");
    await vi.advanceTimersByTimeAsync(WALLET_NETWORK_MS);
    await result;
  });
  it("stops an expired transaction before sending", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(100_000));
    expect(()=>checkWalletTransactionExpiry("101")).not.toThrow();
    expect(()=>checkWalletTransactionExpiry("100")).toThrow("expired and was not sent");
    expect(()=>checkWalletTransactionExpiry("99")).toThrow("expired and was not sent");
  });
});
