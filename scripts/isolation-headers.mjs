export const ISOLATION_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export function applyIsolationHeaders(headers = {}) {
  return { ...headers, ...ISOLATION_HEADERS };
}
