// Hourly check for sbc.me/writing (run by .github/workflows/writing-sync.yml).
// Compares Substack's posts, likes and comment counts with what the live site
// was built from (/writing/sync.json), and if they differ, POSTs the Workers
// Builds deploy hook in DEPLOY_HOOK_URL so Cloudflare rebuilds the site.
// Pass --force to call the hook even when nothing changed. See docs/writing.md.
import { fetchArchive, fingerprint } from "../worker/substack.js";

const hook = process.env.DEPLOY_HOOK_URL;
const force = process.argv.includes("--force");
if (!hook) {
  console.error("DEPLOY_HOOK_URL is not set (repository secret)");
  process.exit(1);
}

const current = fingerprint(await fetchArchive());
const res = await fetch("https://sbc.me/writing/sync.json", { cache: "no-store" });
const built = res.ok ? (await res.json()).fingerprint : null;

if (current === built && !force) {
  console.log("Up to date with Substack; no rebuild needed.");
  process.exit(0);
}
console.log(force ? "Forced rebuild." : "Substack changed since the last build; rebuilding.");

const hookRes = await fetch(hook, { method: "POST" });
const body = await hookRes.json().catch(() => ({}));
if (!hookRes.ok || body.success === false) {
  console.error(`Deploy hook failed: HTTP ${hookRes.status}`, JSON.stringify(body.errors ?? body));
  process.exit(1);
}
console.log(`Deploy hook accepted: build ${body.result?.build_uuid ?? "(no id)"} on ${body.result?.branch ?? "?"}`);
