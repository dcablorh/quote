import { z } from "zod";

export const roleSchema = z.enum(["admin", "trader", "risk", "approver", "maker"]);
export type Role = z.infer<typeof roleSchema>;

export const assetIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^(native|[A-Za-z0-9]{1,12}(:[A-Za-z0-9]{1,56})?)$/, "unsupported asset identifier");

export const amountTextSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^\d+(\.\d{1,7})?$/, "amount must be a positive decimal with at most 7 decimal places");

export const rfqTicketSchema = z.object({
  sellAssetId: assetIdSchema,
  buyAssetId: assetIdSchema,
  sellAmount: amountTextSchema,
  minReceive: amountTextSchema,
  eligibleMakerIds: z.array(z.string().min(1)).min(1, "select at least one eligible maker").max(10, "maker cap is 10"),
  commitWindowSeconds: z.number().int().min(30).max(3600),
  revealWindowSeconds: z.number().int().min(30).max(3600),
  graceWindowSeconds: z.number().int().min(10).max(3600),
  makerCollateral: amountTextSchema,
  makerCollateralAssetId: assetIdSchema,
  nonRevealPenaltyBps: z.number().int().min(0).max(5000),
  winnerDefaultPenaltyBps: z.number().int().min(0).max(5000),
  feeBps: z.number().int().min(0).max(500),
  referencePrice: amountTextSchema.optional(),
  oracleMaxAgeSeconds: z.number().int().min(10).max(3600).default(300),
  oracleMaxDeviationBps: z.number().int().min(1).max(5000).default(150),
});
export type RfqTicket = z.infer<typeof rfqTicketSchema>;

export const commitSchema = z.object({
  rfqId: z.string().min(1),
  commitment: z.string().regex(/^0x[0-9a-fA-F]{1,64}$/, "commitment must be a field hex string"),
  /** Client-computed hash of the local receipt; never the salt itself. */
  receiptRef: z.string().min(1).max(128),
});

export const revealSchema = z.object({
  rfqId: z.string().min(1),
  receiveAmount: amountTextSchema,
  salt: z.string().regex(/^0x[0-9a-fA-F]{1,64}$/, "salt must be hex"),
});

export const loginSchema = z.object({
  memberId: z.string().min(1),
});

export const counterpartySchema = z.object({
  name: z.string().min(2).max(80),
  organizationId: z.string().min(1).optional(),
  address: z.string().min(2).max(80),
});

export const riskLimitSchema = z.object({
  assetId: assetIdSchema,
  maxExposure: amountTextSchema,
});

export const webhookSchema = z.object({
  url: z.string().url(),
  events: z
    .array(z.enum(["rfq.opened", "rfq.reveal_closed", "rfq.finalized", "rfq.settled", "rfq.expired", "rfq.refunded"]))
    .min(1),
});
export type WebhookSubscription = z.infer<typeof webhookSchema>;
