export function rfqNumber(value: string) {
  if (!/^\d{1,20}$/.test(value) || BigInt(value) >= (1n << 64n)) throw new Error("Enter a whole RFQ number from 0 to 18,446,744,073,709,551,615.");
  return BigInt(value);
}
