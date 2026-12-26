// Shared by the build (lib/substack.ts) and the Worker's scheduled resync
// (worker/index.js). Substack stays the source of truth; sbc.me/writing mirrors
// its public posts, likes and comments. See docs/writing.md.

export const SUBSTACK_URL = "https://samcat.substack.com";

// One request at a time, retried with backoff, so a build that renders many
// pages at once doesn't trip Substack's rate limit.
let queue = Promise.resolve();
export function substackJson(url) {
  const run = queue.then(() => fetchWithRetry(String(url)));
  queue = run.catch(() => {});
  return run;
}

async function fetchWithRetry(url) {
  let last = "";
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    try {
      const res = await fetch(url, { headers: { accept: "application/json" } });
      if (res.ok) return await res.json();
      last = `${res.status} ${res.statusText}`;
      if (res.status !== 429 && res.status < 500) break;
    } catch (err) {
      last = String(err);
    }
  }
  throw new Error(`Substack request failed (${last}): ${url}`);
}

// Every post in the archive, newest first. The archive API pages with a cursor
// (it rejects offset) and leaves out post bodies.
export async function fetchArchive(base = SUBSTACK_URL) {
  const posts = [];
  let cursor = null;
  const seen = new Set();
  for (let page = 0; page < 50; page++) {
    const url = new URL("/api/v1/archive", base);
    url.searchParams.set("sort", "new");
    url.searchParams.set("limit", "12");
    if (cursor) url.searchParams.set("cursor", cursor);
    const data = await substackJson(url);
    if (!data || !Array.isArray(data.posts)) throw new Error("Substack archive response is missing posts");
    posts.push(...data.posts);
    const next = data.nextCursor;
    if (!next) break;
    if (typeof next !== "string" && typeof next !== "number") throw new Error("Invalid Substack archive cursor");
    cursor = String(next);
    if (seen.has(cursor) || page === 49) {
      throw new Error("Substack archive pagination incomplete");
    }
    seen.add(cursor);
  }
  return posts.filter((p) => p.audience === "everyone" && p.type === "newsletter");
}

// A short string that changes when a post is added, renamed or removed, or when
// its like or comment count moves. The build writes it to /writing/sync.json and
// the Worker compares it with Substack's to decide whether to rebuild.
export function fingerprint(posts) {
  return posts
    .map((p) => [p.id, p.title, p.subtitle ?? "", p.reaction_count ?? 0, p.comment_count ?? 0].join(":"))
    .join("|");
}
