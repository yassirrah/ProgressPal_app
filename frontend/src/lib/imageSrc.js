import { client } from './apiClient';

/** Uploaded photos arrive as paths on the API server ("/api/avatars/..."); other values are used as they are. */
export function imageSrc(value) {
  if (!value || !value.startsWith('/api/')) return value || '';
  const base = String(client.defaults.baseURL || '').replace(/\/$/, '');
  return `${base}${value.slice('/api'.length)}`;
}
