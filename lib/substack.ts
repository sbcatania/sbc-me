// Build-time mirror of Sam's Substack for sbc.me/writing. Substack is the source
// of truth: this only reads its public API while `next build` runs, and the
// Worker's hourly check (worker/index.js) rebuilds the site when something
// changes. See docs/writing.md.
import { parse, type HTMLElement } from "node-html-parser";
import { readFileSync } from "node:fs";
import { SUBSTACK_URL, fetchArchive, fingerprint, substackJson } from "../worker/substack.js";
import { loadWritingSnapshot, validateSnapshot, type WritingSnapshot } from "./writing-snapshot.ts";

export { SUBSTACK_URL };

export type PostSummary = {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  date: string;
  url: string;
  likes: number;
  commentCount: number;
  coverImage: string | null;
};

export type Comment = {
  id: number;
  name: string;
  handle: string | null;
  photo: string | null;
  body: string;
  date: string;
  likes: number;
  children: Comment[];
};

export type Post = PostSummary & {
  html: string;
  comments: Comment[];
};

type RawPost = {
  id: number;
  slug: string;
  title: string;
  subtitle?: string | null;
  post_date: string;
  canonical_url: string;
  reaction_count?: number;
  comment_count?: number;
  cover_image?: string | null;
  body_html?: string | null;
};

type RawComment = {
  id: number;
  name?: string | null;
  handle?: string | null;
  photo_url?: string | null;
  body?: string | null;
  date: string;
  reaction_count?: number;
  deleted?: boolean;
  suppressed?: boolean;
  status?: string;
  children?: RawComment[];
};

async function getJson<T>(path: string): Promise<T> {
  return substackJson(new URL(path, SUBSTACK_URL)) as Promise<T>;
}

function summarize(p: RawPost): PostSummary {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    subtitle: p.subtitle || null,
    date: p.post_date,
    url: p.canonical_url,
    likes: p.reaction_count ?? 0,
    commentCount: p.comment_count ?? 0,
    coverImage: p.cover_image ?? null,
  };
}

let snapshot: Promise<WritingSnapshot> | null = null;

export async function fetchLiveSnapshot(): Promise<WritingSnapshot> {
  const posts = await fetchArchive() as RawPost[];
  // Never publish an unexpectedly empty/partial archive as a successful mirror.
  if (!posts.length) throw new Error("Substack returned an empty public archive");
  const observedAt = new Date().toISOString();
  const slugs = new Set(posts.map((post) => post.slug));
  const rendered: Post[] = [];
  for (const post of posts) {
    const raw = await getJson<RawPost>(`/api/v1/posts/${encodeURIComponent(post.slug)}`);
    if (raw.id !== post.id || raw.slug !== post.slug || typeof raw.body_html !== "string") {
      throw new Error(`Substack post response was incomplete: ${post.slug}`);
    }
    const result = await getJson<{ comments: RawComment[] }>(
      `/api/v1/post/${raw.id}/comments?all_comments=true&sort=oldest_first`,
    );
    if (!Array.isArray(result.comments)) throw new Error(`Substack comments response was incomplete: ${post.slug}`);
    // Use one archive observation for all metadata and the fingerprint. This
    // keeps the poll and build consistent even if a count changes mid-build.
    rendered.push({
      ...summarize(post),
      html: cleanBody(raw.body_html, raw.canonical_url, slugs),
      comments: cleanComments(result.comments),
    });
  }
  return { version: 1, syncedAt: observedAt, fingerprint: fingerprint(posts), posts: rendered };
}

// npm run build prepares one immutable input before Next starts its parallel
// route generation. Dev can use the same file or fetch once per process.
export function getWritingSnapshot(): Promise<WritingSnapshot> {
  snapshot ??= (async () => {
    try {
      return validateSnapshot(JSON.parse(readFileSync(".writing-snapshot.json", "utf8")));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      const seed = JSON.parse(readFileSync("writing-cache/seed.json", "utf8"));
      return loadWritingSnapshot(fetchLiveSnapshot, seed);
    }
  })();
  return snapshot;
}

export async function getPosts(): Promise<PostSummary[]> {
  return (await getWritingSnapshot()).posts.map(({ html: _html, comments: _comments, ...summary }) => summary);
}

export async function getFingerprint(): Promise<string> {
  return (await getWritingSnapshot()).fingerprint;
}

export async function getPost(slug: string): Promise<Post> {
  const post = (await getWritingSnapshot()).posts.find((p) => p.slug === slug);
  if (!post) throw new Error(`Unknown writing slug: ${slug}`);
  return post;
}

function cleanComments(raw: RawComment[]): Comment[] {
  return raw
    .filter((c) => !c.deleted && !c.suppressed && c.status !== "hidden")
    .map((c) => ({
      id: c.id,
      name: c.name || "Someone",
      handle: c.handle || null,
      photo: c.photo_url ? substackImage(c.photo_url, 64) : null,
      body: c.body ?? "",
      date: c.date,
      likes: c.reaction_count ?? 0,
      children: cleanComments(c.children ?? []),
    }))
    .filter((c) => c.body.trim() || c.children.length);
}

/** A square, resized copy of a Substack image from its CDN. */
function substackImage(src: string, size: number): string {
  return `https://substackcdn.com/image/fetch/w_${size},h_${size},c_fill,f_auto,q_auto:good/${encodeURIComponent(src)}`;
}

function substackResized(src: string, width: number): string {
  return `https://substackcdn.com/image/fetch/w_${width},c_limit,f_auto,q_auto:good,fl_progressive:steep/${encodeURIComponent(src)}`;
}

/** The uploaded file behind a Substack <img>, from its data-attrs or its CDN URL. */
function originalImage(img: HTMLElement): string | null {
  try {
    const attrs = JSON.parse(img.getAttribute("data-attrs") ?? "null");
    if (typeof attrs?.src === "string" && attrs.src.startsWith("https://")) return attrs.src;
  } catch {
    // fall through to the URL
  }
  const tail = img.getAttribute("src")?.match(/^https:\/\/substackcdn\.com\/image\/fetch\/[^/]+\/(https%3A.+)$/)?.[1];
  return tail ? decodeURIComponent(tail) : null;
}

function replaceWith(el: HTMLElement, html: string) {
  el.replaceWith(parse(html));
}

/**
 * Substack's post HTML, trimmed to what reads well on sbc.me: no subscribe
 * forms, image-expand buttons or Substack classes on links, links to other
 * mirrored posts kept on sbc.me, and outside links opening in a new tab.
 */
export function cleanBody(html: string, postUrl: string, mirroredSlugs: Set<string>): string {
  const root = parse(html);

  root.querySelectorAll("script, style, form, iframe, .image-link-expand").forEach((el) => el.remove());

  root.querySelectorAll(".subscription-widget-wrap-editor").forEach((el) =>
    replaceWith(el, `<p><a href="${SUBSTACK_URL}/subscribe">Subscribe on Substack</a></p>`),
  );

  root.querySelectorAll(".native-video-embed, .video-embed, .youtube-wrap, .tweet").forEach((el) =>
    replaceWith(el, `<p><a href="${postUrl}">Watch on Substack ↗</a></p>`),
  );

  root.querySelectorAll(".button-wrapper a").forEach((a) => a.removeAttribute("class"));
  root.querySelectorAll(".button-wrapper").forEach((p) => p.removeAttribute("data-attrs"));

  root.querySelectorAll("a[href]").forEach((a) => {
    const href = a.getAttribute("href") ?? "";
    a.removeAttribute("contenteditable");
    if (href.startsWith("#")) {
      a.removeAttribute("target");
      return;
    }
    const mirrored = href.match(/^https:\/\/samcat\.substack\.com\/p\/([^/?#]+)/);
    if (mirrored && mirroredSlugs.has(mirrored[1])) {
      a.setAttribute("href", `/writing/${mirrored[1]}`);
      a.removeAttribute("target");
      return;
    }
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
  });

  // Substack's own image URLs carry a signature that its CDN doesn't always
  // honor off Substack, so rebuild them from the original file. <picture>'s
  // <source> tags would override the <img>, so they go too.
  root.querySelectorAll("picture source").forEach((el) => el.remove());
  root.querySelectorAll("img").forEach((img) => {
    const original = originalImage(img);
    if (original) {
      img.setAttribute("src", substackResized(original, 1200));
      img.setAttribute("srcset", [600, 1200, 1800].map((w) => `${substackResized(original, w)} ${w}w`).join(", "));
      img.setAttribute("sizes", "(min-width: 624px) 576px, calc(100vw - 48px)");
    }
    img.removeAttribute("data-attrs");
    img.setAttribute("loading", "lazy");
    img.setAttribute("decoding", "async");
  });
  root.querySelectorAll("a.image-link").forEach((a) => {
    const img = a.querySelector("img");
    const original = img && img.getAttribute("src")?.match(/\/image\/fetch\/[^/]+\/(.+)$/)?.[1];
    if (original) a.setAttribute("href", decodeURIComponent(original));
  });

  return root.toString();
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/Los_Angeles",
  });
}
