import type { Post } from "./substack";

export type WritingSnapshot = {
  version: 1;
  syncedAt: string;
  fingerprint: string;
  posts: Post[];
  source?: "live" | "last-good";
};

const MIRROR = "https://sbc.me/writing";

function fingerprint(posts: Post[]): string {
  return posts.map((p) => [p.id, p.title, p.subtitle ?? "", p.likes, p.commentCount].join(":")).join("|");
}

function validComment(c: unknown): boolean {
  if (!c || typeof c !== "object") return false;
  const p = c as Record<string, unknown>;
  return Number.isSafeInteger(p.id) && typeof p.name === "string" &&
    (p.handle === null || typeof p.handle === "string") &&
    (p.photo === null || typeof p.photo === "string") &&
    typeof p.body === "string" && typeof p.date === "string" &&
    Number.isFinite(Date.parse(p.date)) &&
    Number.isSafeInteger(p.likes) && Number(p.likes) >= 0 &&
    Array.isArray(p.children) && p.children.every(validComment);
}

export function validateSnapshot(value: unknown): WritingSnapshot {
  if (!value || typeof value !== "object") throw new Error("Invalid writing snapshot");
  const s = value as WritingSnapshot;
  if (s.version !== 1 || !Number.isFinite(Date.parse(s.syncedAt)) ||
      typeof s.fingerprint !== "string" || !Array.isArray(s.posts) || !s.posts.length) {
    throw new Error("Missing writing snapshot metadata");
  }
  const ids = new Set<number>();
  const slugs = new Set<string>();
  for (const p of s.posts) {
    if (!p || !Number.isSafeInteger(p.id) || ids.has(p.id) ||
        typeof p.slug !== "string" || !/^[a-z0-9_-]+$/i.test(p.slug) || slugs.has(p.slug) ||
        typeof p.title !== "string" || !p.title ||
        (p.subtitle !== null && typeof p.subtitle !== "string") ||
        typeof p.date !== "string" || !Number.isFinite(Date.parse(p.date)) ||
        typeof p.url !== "string" || p.url !== `https://samcat.substack.com/p/${p.slug}` ||
        !Number.isSafeInteger(p.likes) || p.likes < 0 ||
        !Number.isSafeInteger(p.commentCount) || p.commentCount < 0 ||
        (p.coverImage !== null && typeof p.coverImage !== "string") ||
        typeof p.html !== "string" || !Array.isArray(p.comments) ||
        !p.comments.every(validComment)) {
      throw new Error("Invalid or duplicate post in writing snapshot");
    }
    ids.add(p.id);
    slugs.add(p.slug);
  }
  if (fingerprint(s.posts) !== s.fingerprint) throw new Error("Writing snapshot fingerprint mismatch");
  return s;
}

type ReadJson = (url: string) => Promise<unknown>;

async function readJson(url: string): Promise<unknown> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Mirror returned HTTP ${res.status}: ${url}`);
  return res.json();
}

/** All-or-nothing snapshot. The live response takes precedence. On an upstream
 * failure, an unrelated site build may reuse the exact currently deployed
 * archive; it must never silently roll back to an older bundled copy. */
export async function loadWritingSnapshot(
  fetchLive: () => Promise<unknown>,
  seed: unknown,
  read: ReadJson = readJson,
): Promise<WritingSnapshot> {
  try {
    return { ...validateSnapshot(await fetchLive()), source: "live" };
  } catch (error) {
    console.warn("Substack sync unavailable; checking last known-good public mirror:", String(error));
    // Verify both fingerprint and timestamp against the production site. If
    // the site is unreachable or a deploy races these reads, fail closed.
    const meta = await read(`${MIRROR}/sync.json`) as { fingerprint?: unknown; syncedAt?: unknown };
    if (typeof meta?.fingerprint !== "string" || typeof meta?.syncedAt !== "string" ||
        !Number.isFinite(Date.parse(meta.syncedAt))) throw new Error("Cannot verify current writing mirror");
    const match = (s: WritingSnapshot) => s.fingerprint === meta.fingerprint && s.syncedAt === meta.syncedAt;
    let cached: WritingSnapshot | null = null;
    try {
      const candidate = validateSnapshot(await read(`${MIRROR}/snapshot.json`));
      if (match(candidate)) cached = candidate;
    } catch {
      // Initial migration has no deployed snapshot endpoint yet.
    }
    if (!cached) {
      const candidate = validateSnapshot(seed);
      if (match(candidate)) cached = candidate;
    }
    if (!cached) throw new Error("Cannot verify a snapshot matching the current live writing mirror; keeping last deployment");
    return { ...cached, source: "last-good" };
  }
}
