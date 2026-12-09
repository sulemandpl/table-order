// The one error shape of every refused or failed request (contract ErrorBody, BR5.4).

export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'TABLE_NOT_FOUND'
  | 'ITEM_NOT_FOUND'
  | 'ORDER_NOT_FOUND'
  | 'ITEM_SOLD_OUT'
  | 'TABLE_CLOSED'
  | 'STATUS_CONFLICT'
  | 'ORDERS_STILL_OPEN'
  | 'NO_ORDERS'
  | 'NOT_FOUND'
  | 'INTERNAL_ERROR'
  // v2 (C8 to C12, shared ErrorCodeV2)
  | 'SIGN_IN_REQUIRED'
  | 'WRONG_PIN'
  | 'TOO_MANY_TRIES'
  | 'OPTIONS_INVALID'
  | 'SPECIAL_NOT_RUNNING'
  | 'NOT_ENOUGH_PORTIONS'
  | 'SPECIAL_ALREADY_RUNNING'
  | 'CALL_ALREADY_OPEN'
  | 'LINE_NOT_FOUND'
  | (string & {});

export interface ErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly httpStatus: number,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AppError';
  }

  toBody(): ErrorBody {
    const body: ErrorBody = { error: { code: this.code, message: this.message } };
    if (this.details !== undefined) body.error.details = this.details;
    return body;
  }
}

export const validationFailed = (message: string, details?: Record<string, unknown>) =>
  new AppError('VALIDATION_FAILED', message, 400, details);

export const signInRequired = () =>
  new AppError('SIGN_IN_REQUIRED', 'Please sign in with the staff PIN.', 401);

export const tableNotFound = () =>
  new AppError('TABLE_NOT_FOUND', 'We couldn\'t find this table.', 404);
