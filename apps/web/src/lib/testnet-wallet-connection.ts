/** Freighter's request promises can remain pending when the extension is unavailable.
 * Bound only pre-broadcast wallet requests; late results are ignored.
 */
export const WALLET_DETECTION_MS = 5_000;
export const WALLET_NETWORK_MS = 10_000;
export const WALLET_APPROVAL_MS = 120_000;

export async function boundedWalletRequest<T>(
  request: () => Promise<T>, timeoutMs: number, timeoutMessage: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(request),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

type NetworkDetails = { networkPassphrase: string; error?: unknown };
type WalletApi = {
  isConnected: () => Promise<{ isConnected: boolean; error?: unknown }>;
  requestAccess: () => Promise<{ address: string; error?: unknown }>;
  getNetworkDetails: () => Promise<NetworkDetails>;
};

export async function verifyTestnetWalletNetwork(
  getNetworkDetails: WalletApi["getNetworkDetails"], expectedPassphrase: string,
) {
  const network = await boundedWalletRequest(
    getNetworkDetails, WALLET_NETWORK_MS,
    "The wallet did not report its network. Unlock Freighter / Varial and retry.",
  );
  if (network.error || network.networkPassphrase !== expectedPassphrase) {
    throw new Error("Switch Freighter / Varial to Stellar Testnet before continuing.");
  }
}

const missingExtension = "Freighter / Varial is not responding. Install or unlock the official extension, then retry.";

export async function connectTestnetWallet(
  api: WalletApi, expectedPassphrase: string, onStatus: (message: string) => void,
) {
  onStatus("Checking for Freighter / Varial…");
  const availability = await boundedWalletRequest(api.isConnected, WALLET_DETECTION_MS, missingExtension);
  if (availability.error || !availability.isConnected) throw new Error(missingExtension);
  onStatus("Approve account access in your wallet.");
  const result = await boundedWalletRequest(
    api.requestAccess, WALLET_APPROVAL_MS,
    "Wallet approval timed out. Close any old wallet prompt and retry.",
  );
  if (result.error || !result.address) throw new Error("Connect Freighter / Varial and approve account access.");
  onStatus("Checking the wallet network…");
  await verifyTestnetWalletNetwork(api.getNetworkDetails, expectedPassphrase);
  return result.address;
}

export const WALLET_ACCOUNT_CHANGED = "Your wallet account has changed or could not be read. This transaction was not sent. Connect your wallet again, then review the transaction.";

export async function verifyTestnetWalletIdentity(
  api: { getAddress: () => Promise<{ address: string; error?: unknown }>; getNetworkDetails: WalletApi["getNetworkDetails"] },
  address: string, expectedPassphrase: string,
) {
  const current = await boundedWalletRequest(
    api.getAddress, WALLET_NETWORK_MS,
    "Your wallet did not say which account is active. This transaction was not sent. Unlock your wallet and try again.",
  );
  if (current.error || current.address !== address) throw new Error(WALLET_ACCOUNT_CHANGED);
  await verifyTestnetWalletNetwork(api.getNetworkDetails, expectedPassphrase);
}

export function checkWalletTransactionExpiry(maxTime: string | undefined) {
  if (maxTime && BigInt(maxTime) > 0n && BigInt(Math.floor(Date.now() / 1000)) >= BigInt(maxTime)) {
    throw new Error("This transaction has expired and was not sent. Review the transaction again to create a new one.");
  }
}
