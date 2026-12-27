export class ApiError extends Error {
  constructor(message, { status = null, type = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.type = type;
  }
}
