export async function sha256(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPasswordWithSalt(password: string): Promise<string> {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const salt = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const digest = await sha256(`${salt}:${password}`);
  return `${salt}:${digest}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const clean = (storedHash || '').trim();
  if (!clean) return false;
  if (clean.includes(':')) {
    const [salt, expected] = clean.split(':');
    if (!salt || !expected) return false;
    const actual = await sha256(`${salt}:${password}`);
    return actual === expected;
  }
  const actual = await sha256(password);
  return actual === clean;
}

export function getEffectiveAdminHash(settingsHash?: string): string {
  const envHash = String(import.meta.env.VITE_ADMIN_PASSWORD_HASH || '').trim();
  return (settingsHash || '').trim() || envHash;
}

export function formatCurrency(num: number): string {
  return '₹' + Number(num || 0).toLocaleString('en-IN');
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
