const BASE_URL = import.meta.env.VITE_API_URL;

let token = null;
let onUnauthorized = null;

export function setToken(value) {
  token = value;
}
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}