import axios from 'axios';
import { createSessionRefresh, confirmSession } from './session.js';

const baseURL = (import.meta.env.VITE_API_ORIGIN || '').replace(/\/+$/, '');
const options = { baseURL, withCredentials: true, timeout: 30000 };
const raw = axios.create(options);
const api = axios.create(options);
const publicPaths = /^\/api\/v1\/users\/(?:login|register|verify-email\/[^/]+|logout|refresh-token)$/;
let ending = false;
let epoch = 0;
const session = createSessionRefresh(async () => {
  // Serialize rotation between tabs where the Web Locks API is available.
  const refresh = () => raw.post('/api/v1/users/refresh-token', {});
  if (globalThis.navigator?.locks) await navigator.locks.request('lifediary-refresh', refresh);
  else await refresh();
});
api.interceptors.request.use(config => {
  config.sessionVersion = session.version;
  config.authEpoch = epoch;
  return config;
});
api.interceptors.response.use(response => response, async error => {
  const config = error.config;
  if (ending || config?.authEpoch !== epoch || !config || error.response?.status !== 401 || config.signal?.aborted || publicPaths.test(config.url)) throw error;
  if (config.retried) {
    window.dispatchEvent(new Event('lifediary:session-expired'));
    throw error;
  }
  config.retried = true;
  try { await session.renew(config.sessionVersion); }
  catch (refreshError) {
    if (!ending && config.authEpoch === epoch && !config.signal?.aborted && refreshError.response?.status === 401) window.dispatchEvent(new Event('lifediary:session-expired'));
    throw refreshError;
  }
  if (ending || config.authEpoch !== epoch || config.signal?.aborted) throw error;
  return api(config);
});
// Confirm the browser accepted the login cookies before showing private routes.
export async function startSession(credentials) {
  ending = true; epoch += 1;
  try {
    await session.settle();
    return await confirmSession(raw, credentials);
  } finally { ending = false; }
}
export async function endSession() {
  ending = true; epoch += 1;
  try { await session.settle(); return await raw.post('/api/v1/users/logout', {}); }
  finally { ending = false; }
}
export const errorMessage = (error, fallback = 'Something went wrong. Please try again.') =>
  error.response?.data?.message || (error.code === 'ECONNABORTED' ? 'Request timed out. Please try again.' : fallback);
export default api;
