/**
 * Parse a comma, semicolon, or space separated list of URLs from an environment variable.
 */
function parseConfiguredUrls(envValue) {
  if (!envValue || typeof envValue !== 'string') return [];
  return envValue
    .split(/[,;\s]+/)
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

/**
 * Gets all configured main portal URLs from environment variables.
 * Supports a single URL or multiple comma-separated URLs:
 * VITE_MAIN_LOGIN_URL=https://learn.algorithmics.edu.vn,https://learn.algorithmics.com.vn
 */
export function getAllConfiguredPlatformUrls() {
  const envValue = import.meta.env.VITE_MAIN_LOGIN_URL || import.meta.env.VITE_ALLOWED_PLATFORM_ORIGINS || '';
  return parseConfiguredUrls(envValue);
}

/**
 * Dynamically resolves the main LMS portal URL for the current user session:
 * 1. If running on localhost / 127.0.0.1 -> returns http://localhost:5174
 * 2. If VITE_MAIN_LOGIN_URL contains a URL matching the current host domain -> uses that
 * 3. If running on a subdomain (e.g. ptsy1.learn.domain.com) -> dynamically derives https://learn.domain.com
 * 4. Falls back to the first URL configured in VITE_MAIN_LOGIN_URL or root "/"
 */
export function getMainPlatformUrl() {
  // Redirect destinations must come exclusively from Render/Vite configuration.
  const configured = [...new Set(String(import.meta.env?.VITE_MAIN_LOGIN_URL || '')
    .split(/[,;\s]+/).map(value => {
      try {
        const url = new URL(value);
        if (url.username || url.password) return '';
        if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) return '';
        return url.origin;
      } catch { return ''; }
    }).filter(Boolean))];
  if (!configured.length) throw new Error('Configure VITE_MAIN_LOGIN_URL with a valid LMS portal URL.');
  if (configured.length === 1 || typeof window === 'undefined') return configured[0];
  const match = value => {
    try { const origin = new URL(value).origin; return configured.includes(origin) ? origin : ''; }
    catch { return ''; }
  };
  const candidates = [];
  try {
    const params = new URLSearchParams(window.location.search);
    candidates.push(params.get('platformOrigin'), params.get('portal'));
  } catch {}
  for (const name of ['sessionStorage', 'localStorage']) {
    try {
      const storage = window[name];
      for (const key of ['lms_platform_origin','algo_lms_platform_origin','lms_main_portal_url']) candidates.push(storage.getItem(key));
    } catch {}
  }
  try { candidates.push(document.referrer); } catch {}
  for (const candidate of candidates) {
    const origin = match(candidate);
    if (origin) return origin;
  }
  const hostname = window.location.hostname.toLowerCase();
  return configured.find(origin => {
    const host = new URL(origin).hostname.toLowerCase();
    return hostname === host || hostname.endsWith('.' + host);
  }) || configured[0];
}

/**
 * Resolves the origin (protocol + host + port) of the main portal.
 */
export function getMainPlatformOrigin() {
  const mainUrl = getMainPlatformUrl();
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5174';
    return new URL(mainUrl, base).origin;
  } catch {
    return mainUrl.replace(/\/+$/, '');
  }
}

/**
 * URL to redirect to when logging out.
 */
export function getMainPlatformSignOutUrl() {
  return `${getMainPlatformOrigin()}/auth/sign-out`;
}
