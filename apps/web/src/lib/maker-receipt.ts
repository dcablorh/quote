import { parseAmount } from "@sealquote/domain";

export interface LocalReceipt {
  rfqId: string;
  makerId: string;
  salt: string;
  receiveAmount: string;
  commitment: string;
  createdAt: number;
}

export function storageKey(rfqId: string, makerId: string) {
  return `sq_commit_v1:${rfqId}:${makerId}`;
}

type ReceiptStorage = Pick<Storage, "getItem" | "setItem">;

/** Save the exact private receipt before the irreversible commit request. An uncertain request must be retried with the same receipt. */
export async function submitWithReceipt(storage: ReceiptStorage, receipt: LocalReceipt, submit: () => Promise<void>, onSaved: () => void) {
  const key = storageKey(receipt.rfqId, receipt.makerId);
  const serialized = JSON.stringify(receipt);
  try {
    const existing = storage.getItem(key);
    if (existing !== null && existing !== serialized) {
      throw new Error("A different private receipt is already saved. Keep that receipt; refresh before retrying.");
    }
    storage.setItem(key, serialized);
    if (storage.getItem(key) !== serialized) throw new Error("Private receipt storage could not be verified.");
  } catch (cause) {
    throw new Error("Could not safely save the private quote and salt. No commit was sent. Enable browser storage and retry.", { cause });
  }
  onSaved();
  await submit();
}

export function isRecordedReceipt(
  receipt: LocalReceipt,
  detail: { id?: string; commits?: { makerId: string; commitment: string }[] } | null,
): boolean {
  if (!detail || detail.id !== receipt.rfqId || !Array.isArray(detail.commits)) return false;
  return detail.commits.some((c) => c.makerId === receipt.makerId && c.commitment === receipt.commitment);
}

export function validMakerAmount(value: string) {
  try {
    if (!/^\d+(\.\d{1,7})?$/.test(value)) return false;
    parseAmount(value);
    return true;
  } catch { return false; }
}
