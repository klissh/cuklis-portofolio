/**
 * Memvalidasi bahwa URL menggunakan skema http:// atau https:// yang aman.
 * Memblokir skema berbahaya seperti javascript:, data:, vbscript:, dll.
 */
export function isSafeHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Validasi logo skill: menerima URL http(s) yang aman atau path lokal `/techstack/...`
 * tanpa traversal segmen (`..`).
 */
export function isSafeSkillLogoUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith('/techstack/') && !trimmed.includes('..') && !trimmed.startsWith('//')) {
    return true;
  }

  return isSafeHttpUrl(trimmed);
}
