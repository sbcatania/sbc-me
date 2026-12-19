// Shared by the build (lib/substack.ts) and the Worker's scheduled resync
// (worker/index.js). Substack stays the source of truth; sbc.me/writing mirrors
// its public posts, likes and comments. See docs/writing.md.

export const SUBSTACK_URL = "https://samcat.substack.com";

// Every post in the archive, newest first. The archive API pages with a cursor
// (it rejects offset) and leaves out post bodies.
export async function fetchArchive(base = SUBSTACK_URL) {
  const posts = [];
  let cursor = null;
  for (let page = 0; page < 50; page++) {
    const url = new URL("/api/v1/archive", base);
    url.searchParams.set("sort", "new");
    url.searchParams.set("limit", "12");
    if (cursor) url.searchParams.set("cursor", cursor);
    const res = await fetch(url, { headers: { accept: "application/json", "user-agent": "sbc.me writing sync" } });
    if (!res.ok) throw new Error(`Substack archive: ${res.status} for ${url}`);
    const data = await res.json();
    posts.push(...(data.posts ?? []));
    cursor = data.nextCursor;
    if (!cursor) break;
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
