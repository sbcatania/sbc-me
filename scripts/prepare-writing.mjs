// Resolve writing input once BEFORE Next's parallel static rendering.
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { fetchLiveSnapshot } from "../lib/substack.ts";
import { loadWritingSnapshot } from "../lib/writing-snapshot.ts";

const seed = JSON.parse(readFileSync("writing-cache/seed.json", "utf8"));
const snapshot = await loadWritingSnapshot(fetchLiveSnapshot, seed);
writeFileSync(".writing-snapshot.json.tmp", JSON.stringify(snapshot));
renameSync(".writing-snapshot.json.tmp", ".writing-snapshot.json");
console.log(`Writing: ${snapshot.posts.length} posts (${snapshot.source}, source sync ${snapshot.syncedAt})`);
