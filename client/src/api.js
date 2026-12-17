const BASE_URL = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'sweety.token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(message, { status, fieldErrors } = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors || {};
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (networkError) {
    throw new ApiError('Cannot reach the server. Is the API running?');
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const fieldErrors = {};
    (data.errors || []).forEach((error) => {
      if (!fieldErrors[error.field]) fieldErrors[error.field] = error.message;
    });
    const firstFieldError = Object.values(fieldErrors)[0];
    throw new ApiError(data.message || firstFieldError || 'Something went wrong.', {
      status: response.status,
      fieldErrors,
    });
  }

  return data;
}

export const api = {
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  me: () => request('/auth/me'),
  meta: () => request('/meta'),

  listReadings: (page = 1, limit = 20) => request(`/readings?page=${page}&limit=${limit}`),
  createReading: (payload) => request('/readings', { method: 'POST', body: payload }),
  updateReading: (id, payload) => request(`/readings/${id}`, { method: 'PUT', body: payload }),
  deleteReading: (id) => request(`/readings/${id}`, { method: 'DELETE' }),

  report: (type, date) => request(`/reports/${type}?date=${date}`),
};
