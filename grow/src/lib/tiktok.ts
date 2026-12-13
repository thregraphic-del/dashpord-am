// Mirrors public.normalize_tiktok_username / is_valid_tiktok_username in SQL.
export function normalizeTikTok(raw: string): string {
  return raw.trim().replace(/^@/, "").toLowerCase();
}

export function isValidTikTok(raw: string): boolean {
  const u = normalizeTikTok(raw);
  return /^[a-z0-9_.]{1,23}[a-z0-9_]$/.test(u) && !u.includes("..");
}

/** Public profile link. Opening it does NOT prove the member owns the account. */
export function tiktokProfileUrl(username: string): string {
  return `https://www.tiktok.com/@${encodeURIComponent(normalizeTikTok(username))}`;
}
