# sbc.me/writing (Substack mirror)

Sam's Substack (samcat.substack.com) is the source of truth. sbc.me/writing is a
read-only copy of its public posts, likes and comments in the site's own style.
Nobody can like or comment from sbc.me; every post links back to Substack for that.

## How it works

- **At build time** `lib/substack.ts` reads Substack's public, unauthenticated API:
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
   title, subtitle, like count and comment count (`worker/substack.js`).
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

Comment edits that don't change a count only show up at the next rebuild for
some other reason.

If Substack is unreachable at build time the build fails, so Cloudflare keeps
serving the last good deploy.
