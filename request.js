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

export async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const tokenSent = auth && Boolean(token);
  if (tokenSent) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server');
  }

  if (res.status === 204) return null;

  let data = null;
  try {
    data = await res.json();
  } catch {

    }

  if (!res.ok) {
    if (res.status === 401 && tokenSent && onUnauthorized) onUnauthorized();
    throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`);
  }
  return data;
}