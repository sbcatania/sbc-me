# sbc.me/writing (Substack mirror)

Sam's Substack (samcat.substack.com) is the source of truth. sbc.me/writing is a
read-only copy of its public posts, likes and comments in the site's own style.
Nobody can like or comment from sbc.me; every post links back to Substack for that.

## How it works

- **Before the build** `scripts/prepare-writing.mjs` resolves one immutable snapshot using `lib/substack.ts` and Substack's existing public, unauthenticated API:
  - `/api/v1/archive?sort=new&limit=12` for the post list (pages with `cursor`; `offset` is rejected, and there are no bodies here)
  - `/api/v1/posts/<slug>` for each body (`body_html`) and its like/comment counts
  - `/api/v1/post/<id>/comments?all_comments=true` for threaded comments
- `app/writing/page.tsx` lists posts; `app/writing/[slug]/page.tsx` renders one
  post plus its comments. Each post page's canonical URL is the Substack post, so
  search engines credit Substack.
- `cleanBody()` trims Substack's HTML: drops subscribe forms and image-expand
  buttons, turns video embeds into a "Watch on Substack" link, keeps links between
  mirrored posts on sbc.me, and opens outside links in a new tab. Styles for the
  remaining plain HTML live under `.writing-body` in `app/globals.css`.
- **Images**: Substack's CDN URLs carry a `$s_!…!` signature that didn't load in
  a browser off Substack during testing, so images are rebuilt as unsigned
  `substackcdn.com/image/fetch/w_<n>,…/<original>` URLs from each image's original file.

## Staying in sync

The site is a static export, so new posts and comments arrive with a rebuild.

1. The build writes `/writing/sync.json` with a fingerprint of every post's id,
   title, subtitle, like count and comment count (`worker/substack.js`), plus
   the source observation time, build time and whether it used last-good data.
   `/writing/snapshot.json` contains the same public posts and public comments
   already on the site, so the next build can safely reuse it.
2. Every hour, `.github/workflows/writing-sync.yml` runs `scripts/writing-sync.mjs`,
   which recomputes the fingerprint from Substack and compares it with the live
   `sync.json`.
3. If they differ it POSTs to the `DEPLOY_HOOK_URL` repository secret, a Workers
   Builds deploy hook for `main`, which rebuilds and deploys the site. No change,
   no build.

Setup (done Dec 2026): Cloudflare dashboard → Workers & Pages → sbc-me → Settings →
Builds → Deploy Hooks → a hook for `main`, saved in GitHub as the Actions secret
`DEPLOY_HOOK_URL`. Run the workflow by hand from the Actions tab (tick "force" to
rebuild even when nothing changed). A push to main that changes the workflow or the
script also forces one rebuild, to check the hook still works.

(This first ran as a Worker cron, but the hook URL ended up as a GitHub secret, and
GitHub's scheduler keeps the check next to its logs.)

Comment edits that don't change a count only show up at the next successful
live rebuild for some other reason.

## When Substack is unavailable

A 403 means the upstream request was denied; do not use rotating IPs, proxy
workarounds, or private account data to circumvent it. An hourly poll failure
remains visible and does not call the deploy hook. The next normal hourly run
can recover whenever Substack permits the existing requests again. Substack's
[official RSS feed](https://support.substack.com/hc/en-us/articles/360038239391-Is-there-an-RSS-feed-for-my-publication)
was also returning 403 during the December 2026 incident, so it is not relied
on for a replacement (and does not contain full engagement data).

When an unrelated code deployment runs during an upstream outage, the build
uses the last verified public snapshot from the currently deployed site. The
bootstrap seed in `writing-cache/seed.json` contains only already-public,
rendered content reconstructed from the successful Dec 26 15:45 UTC deploy.
It is usable only if its fingerprint **and** source timestamp match production.
After that, the live public snapshot endpoint is preferred. If neither matches,
the build fails rather than roll back the writing archive. The source sync time
is never advanced for a cached build. The generated `.writing-snapshot.json`
is ignored in git and built once before Next's parallel rendering. For an
isolated offline test, copy the seed to that file and invoke `next build`
directly; do not deploy that offline test build.

Run `npm run test:writing-snapshot` to check live/403 paths, seed and current
snapshot validation, stale rollback prevention and malformed archive data.
The normal poll still checks Substack each hour, and the site always links to
Substack for the canonical, current content and engagement. This does not
pretend that new posts or comments can be fetched while the upstream denies
access.

The existing Workers Builds PR-preview command now requires a `previews` block
in Wrangler; the empty block preserves the public site's existing preview
workflow without adding production bindings or changing production routes.
