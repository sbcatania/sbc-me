import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadWritingSnapshot, validateSnapshot } from "../lib/writing-snapshot.ts";
import { fetchArchive } from "../worker/substack.js";

const seed = JSON.parse(readFileSync(new URL("../writing-cache/seed.json", import.meta.url), "utf8"));
const meta = { fingerprint: seed.fingerprint, syncedAt: seed.syncedAt };
const denied = async () => { throw new Error("Substack HTTP 403"); };
const read = async (url) => url.endsWith("/sync.json") ? meta : seed;
const missing = async (url) => {
  if (url.endsWith("/sync.json")) return meta;
  throw new Error("HTTP 404");
};

test("seed matches all 15 public posts and both recently published essays", () => {
  const s = validateSnapshot(seed);
  assert.equal(s.posts.length, 15);
  assert(s.posts.some(p => p.slug === "trying-to-prove-santa-is-real" && p.html.length > 1000));
  assert(s.posts.some(p => p.slug === "a-last-minute-guide-to-gift-giving" && p.html.length > 1000));
});

test("live source wins without reading mirror", async () => {
  const s = await loadWritingSnapshot(async () => seed, seed, async () => assert.fail("should not read mirror"));
  assert.equal(s.source, "live");
});

test("403 preserves last good posts and source timestamp", async () => {
  const s = await loadWritingSnapshot(denied, seed, read);
  assert.equal(s.source, "last-good");
  assert.equal(s.syncedAt, seed.syncedAt);
  assert.deepEqual(s.posts, seed.posts);
});

test("first deploy can use seed only when it matches production", async () => {
  const s = await loadWritingSnapshot(denied, seed, missing);
  assert.equal(s.fingerprint, seed.fingerprint);
});

test("older seed cannot overwrite fresher production mirror", async () => {
  await assert.rejects(loadWritingSnapshot(denied, seed, async url => {
    if (url.endsWith("/sync.json")) return {...meta, fingerprint: "newer"};
    throw new Error("HTTP 404");
  }), /Cannot verify a snapshot/);
});

test("incomplete payload or fingerprint mismatch is rejected", () => {
  assert.throws(() => validateSnapshot({...seed, posts: seed.posts.slice(1)}), /fingerprint mismatch/);
  assert.throws(() => validateSnapshot({...seed, posts: []}), /Missing/);
  assert.throws(() => validateSnapshot({...seed, posts: [{...seed.posts[0], url: "https://example.com"}, ...seed.posts.slice(1)]}), /Invalid/);
});

test("unreachable production stays on last deployment", async () => {
  await assert.rejects(loadWritingSnapshot(denied, seed, async () => { throw new Error("mirror unavailable"); }), /mirror unavailable/);
});

test("malformed archive is rejected, not accepted as empty", async () => {
  const saved = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({error: "missing posts"}), {status: 200});
    await assert.rejects(fetchArchive(), /missing posts/);
  } finally {
    globalThis.fetch = saved;
  }
});

test("live preparation keeps public content and engagement, excludes paid posts", async () => {
  const { fetchLiveSnapshot } = await import("../lib/substack.ts");
  const publicPost = {id: 123, slug: "example", title: "Example", subtitle: null,
    post_date: "2026-12-26T00:00:00Z", canonical_url: "https://samcat.substack.com/p/example",
    reaction_count: 2, comment_count: 1, cover_image: null, audience: "everyone", type: "newsletter"};
  const visited = [];
  const saved = globalThis.fetch;
  try {
    globalThis.fetch = async url => {
      const s = String(url);
      visited.push(s);
      if (s.includes("/archive")) return Response.json({posts:[publicPost, {...publicPost,id:124,slug:"paid",audience:"only_paid"}]});
      if (s.includes("/posts/example")) return Response.json({...publicPost,body_html:"<p>Public text</p><script>alert(1)</script>"});
      if (s.includes("/post/123/comments")) return Response.json({comments:[{id:1,name:"Reader",handle:null,photo_url:null,body:"Public comment",date:"2026-12-26T00:00:00Z",reaction_count:0}]});
      throw new Error("unexpected request: "+s);
    };
    const result = validateSnapshot(await fetchLiveSnapshot());
    assert.equal(result.posts.length, 1);
    assert.equal(result.posts[0].html, "<p>Public text</p>");
    assert.equal(result.posts[0].likes, 2);
    assert.equal(result.posts[0].comments.length, 1);
    assert(!visited.some(s => s.includes("/posts/paid")));
  } finally {
    globalThis.fetch = saved;
  }
});
