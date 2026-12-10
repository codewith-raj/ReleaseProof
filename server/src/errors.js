export class ApiError extends Error {
  constructor(status, message, code = 'INVALID_INPUT') {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function requireThat(condition, message, status = 422, code) {
  if (!condition) throw new ApiError(status, message, code);
}
