import { syncClock } from './clock';

// API'ге суроо:JSON кайтарат, ката болсо Error (message — сервердин коду же тексти, status — HTTP код)
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body, lang } = {}) {
  let url = `/api/meldesh${path}`;
  if (lang) url += `${url.includes('?') ? '&' : '?'}lang=${lang}`;
  let res;
  try {
    res = await fetch(url, {
      method,
      credentials: 'same-origin',
      // FormData (файл жүктөө) — браузер өзү multipart чегин коёт
      headers: body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : undefined,
      body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('network', 0);
  }
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* бош жооп */
  }
  if (!res.ok || json?.success === false) throw new ApiError(json?.message || 'server', res.status);
  syncClock(json?.serverNow || json?.data?.serverNow);
  return json;
}

export const adminApi = (path, opts) => api(`/admin${path}`, opts);
