const API_BASE = '/api';

export function getStoredToken() {
  return localStorage.getItem('sihadir_token');
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('sihadir_token', token);
  } else {
    localStorage.removeItem('sihadir_token');
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body: isFormData
      ? options.body
      : options.body !== undefined && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body
  });

  const payload = await response.json().catch(() => ({}));

  if (response.status === 401 && path !== '/auth/login') {
    setStoredToken(null);
  }

  if (!response.ok) {
    const err = new Error(payload.message || 'Terjadi kesalahan saat menghubungi server.');
    err.status = response.status;
    err.details = payload.errors || null;
    throw err;
  }

  return payload;
}
