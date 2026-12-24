export type DomainErrorCode =
  | "VALIDATION"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_STATE"
  | "DEADLINE_PASSED"
  | "WINDOW_CLOSED"
  | "WINDOW_OPEN"
  | "DUPLICATE"
  | "MAKER_NOT_ELIGIBLE"
  | "MAKER_CAP_REACHED"
  | "INSUFFICIENT_BALANCE"
  | "COMMITMENT_MISMATCH"
  | "INVALID_SALT"
  | "ORACLE_STALE"
  | "ORACLE_DEVIATION"
  | "ORACLE_UNAVAILABLE"
  | "RISK_LIMIT"
  | "CONFLICT"
  | "INTERNAL";

export class DomainError extends Error {
  constructor(
    public code: DomainErrorCode,
    message: string,
    public status = 400,
  ) {
    super(message);
    this.name = "DomainError";
  }
}
