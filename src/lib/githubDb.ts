import type { AwrShopSnapshot, GitHubConfig } from '../types';

const TOKEN_STORAGE_KEY = 'awrshop_github_token';

export function getSavedGitHubToken(): string {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveGitHubToken(token: string): void {
  try {
    const trimmed = token.trim();
    if (trimmed) {
      localStorage.setItem(TOKEN_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage write errors
  }
}

function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function decodeBase64Utf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function getPublicRawUrl(config: GitHubConfig): string {
  const owner = config.owner.trim();
  const repo = config.repo.trim();
  const branch = (config.branch || 'main').trim();
  const filePath = (config.filePath || 'data/awrshop-db.json').replace(/^\/+/, '').trim();
  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
}

export async function fetchPublicGitHubSnapshot(
  config: GitHubConfig
): Promise<AwrShopSnapshot | null> {
  if (!config.owner?.trim() || !config.repo?.trim()) return null;
  const owner = config.owner.trim();
  const repo = config.repo.trim();
  const branch = (config.branch || 'main').trim();
  const filePath = (config.filePath || 'data/awrshop-db.json')
    .replace(/^\/+/, '')
    .trim();

  // 1. Try GitHub Contents API first (no 5-minute raw CDN cache lag)
  try {
    const apiRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}?ref=${encodeURIComponent(
        branch
      )}&t=${Date.now()}`,
      {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
      }
    );
    if (apiRes.ok) {
      const meta = (await apiRes.json()) as { content?: string };
      if (meta.content) {
        const parsed = JSON.parse(decodeBase64Utf8(meta.content)) as AwrShopSnapshot;
        if (parsed && Array.isArray(parsed.products)) {
          return parsed;
        }
      }
    }
  } catch {
    // Fall back to raw URL below
  }

  // 2. Fallback to raw.githubusercontent.com
  const url = `${getPublicRawUrl(config)}?t=${Date.now()}`;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) return null;
  const data = (await res.json()) as AwrShopSnapshot;
  if (!data || !Array.isArray(data.products)) return null;
  return data;
}

export async function pullFromGitHubApi(
  config: GitHubConfig,
  token: string
): Promise<{ snapshot: AwrShopSnapshot; sha: string }> {
  const owner = config.owner.trim();
  const repo = config.repo.trim();
  const branch = (config.branch || 'main').trim();
  const filePath = (config.filePath || 'data/awrshop-db.json').replace(/^\/+/, '').trim();

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }

  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`,
    { headers, cache: 'no-store' }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub pull failed (${res.status}): ${errText.slice(0, 140)}`);
  }

  const json = (await res.json()) as { content: string; sha: string };
  const parsed = JSON.parse(decodeBase64Utf8(json.content)) as AwrShopSnapshot;
  return { snapshot: parsed, sha: json.sha };
}

export async function pushToGitHubApi(
  config: GitHubConfig,
  token: string,
  snapshot: AwrShopSnapshot
): Promise<{ commitUrl?: string; sizeKB: number }> {
  const owner = config.owner.trim();
  const repo = config.repo.trim();
  const branch = (config.branch || 'main').trim();
  const filePath = (config.filePath || 'data/awrshop-db.json').replace(/^\/+/, '').trim();

  if (!owner || !repo) {
    throw new Error('Enter your GitHub username/owner and repository name.');
  }
  if (!token.trim()) {
    throw new Error('Enter a GitHub Personal Access Token (Contents: Read & Write) to push changes.');
  }

  const endpoint = `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`;
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'Content-Type': 'application/json',
  };

  // Look up existing file SHA so GitHub updates instead of returning 422
  let existingSha: string | undefined;
  const checkRes = await fetch(`${endpoint}?ref=${encodeURIComponent(branch)}`, {
    headers,
    cache: 'no-store',
  });
  if (checkRes.ok) {
    const meta = (await checkRes.json()) as { sha?: string };
    existingSha = meta.sha;
  }

  const payloadString = JSON.stringify(snapshot, null, 2);
  const sizeKB = Math.max(1, Math.round(new TextEncoder().encode(payloadString).length / 1024));

  const body: Record<string, unknown> = {
    message: `Update AwrShop database (${new Date().toISOString().split('T')[0]})`,
    content: encodeBase64Utf8(payloadString),
    branch,
  };
  if (existingSha) {
    body.sha = existingSha;
  }

  const putRes = await fetch(endpoint, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  });

  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`GitHub push failed (${putRes.status}): ${errText.slice(0, 160)}`);
  }

  const result = (await putRes.json()) as { commit?: { html_url?: string } };
  return { commitUrl: result.commit?.html_url, sizeKB };
}

export function downloadSnapshotJson(snapshot: AwrShopSnapshot): number {
  const json = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'awrshop-db.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return Math.max(1, Math.round(blob.size / 1024));
}

export function parseSnapshotFile(file: File): Promise<AwrShopSnapshot> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AwrShopSnapshot;
        if (!parsed || !Array.isArray(parsed.products)) {
          reject(new Error('Invalid AwrShop JSON file format.'));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new Error('Could not parse JSON backup file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read JSON file.'));
    reader.readAsText(file);
  });
}
