const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1';

export async function api(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const fieldErrors = result.errors ? Object.values(result.errors).flat().join(' ') : '';
    throw new Error(fieldErrors || result.message || 'Something went wrong. Please try again.');
  }
  return result.data;
}

export function paginatedData(payload) {
  return Array.isArray(payload?.data) ? payload.data : [];
}
