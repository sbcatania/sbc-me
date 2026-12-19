// sbc.me on Cloudflare Workers. Everything is a static file in ./out, except the
// diagram editor: diagrams live only in each visitor's browser, so the build makes
// one placeholder page (/systems/d/_) and this Worker serves it for every id.
// Both the page (/systems/d/<id>) and its client-navigation payload
// (/systems/d/<id>.txt) map to the placeholder; the page reads the id from the URL.
//
// It also keeps sbc.me/writing in sync with Substack: every hour (the cron in
// wrangler.jsonc) it compares Substack's posts, likes and comment counts with
// what the last build saw, and if they differ it starts a fresh build through a
// Workers Builds deploy hook. See docs/writing.md.
import { fetchArchive, fingerprint } from "./substack.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/systems\/d\/[^/]+?(\.txt)?$/);
    if (m) {
      url.pathname = `/systems/d/_${m[1] ?? ""}`;
      return env.ASSETS.fetch(new Request(url, request));
    }
    return env.ASSETS.fetch(request);
  },

  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(resyncWriting(env));
  },
};

async function resyncWriting(env) {
  if (!env.DEPLOY_HOOK_URL) {
    console.log("writing sync: DEPLOY_HOOK_URL is not set, skipping");
    return;
  }
  const [current, built] = await Promise.all([
    fetchArchive().then(fingerprint),
    env.ASSETS.fetch("https://sbc.me/writing/sync.json")
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => data.fingerprint ?? null)
      .catch(() => null),
  ]);
  if (current === built) {
    console.log("writing sync: up to date");
    return;
  }
  const res = await fetch(env.DEPLOY_HOOK_URL, { method: "POST" });
  console.log(`writing sync: Substack changed, deploy hook answered ${res.status}`);
}
