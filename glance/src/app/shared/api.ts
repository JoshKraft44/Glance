export const API_BASE_URL = '/api';
export const AUTH_API_BASE_URL = '/api/auth';

export function resolvePublicPath(path: string): string {
  if (!path) {
    return '';
  }

  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  return path.startsWith('/') ? path : `/${path}`;
}
