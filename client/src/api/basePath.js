export function apiBasePath(configured) {
  const path = configured || '/api/v1';
  if (!path.startsWith('/') || path.startsWith('//') || /[?#\\\s\u0000-\u001f\u007f]/.test(path)) {
    throw new Error('VITE_API_BASE_URL must be a same-origin path, such as /api/v1.');
  }
  return path.replace(/\/+$/, '');
}
