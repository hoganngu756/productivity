/**
 * Cleans up a typed link: adds https:// when there's no scheme. Empty stays empty; anything that isn't a
 * web address (plain words, javascript:, mailto:) gives null.
 */
export function normalizeUrl(input: string): string | null {
  const text = input.trim();
  if (!text) return '';
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    const isWeb = url.protocol === 'https:' || url.protocol === 'http:';
    return isWeb && url.hostname.includes('.') && !url.username ? url.href : null;
  } catch {
    return null;
  }
}
