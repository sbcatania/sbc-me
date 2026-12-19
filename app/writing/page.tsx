import type { Metadata } from "next";
import Link from "next/link";
import { SUBSTACK_URL, formatDate, getPosts } from "@/lib/substack";

export const metadata: Metadata = {
  title: "Writing · Sam Catania",
  description: "Posts from Sam Catania's Substack",
  alternates: { types: { "application/rss+xml": `${SUBSTACK_URL}/feed` } },
};

const linkClass = "text-foreground underline underline-offset-2 hover:text-muted-foreground transition-colors";

export default async function Writing() {
  const posts = await getPosts();
  return (
    <main className="bio-page flex min-h-screen justify-center px-6 py-24 font-mono bg-background text-foreground">
      <div className="w-full max-w-xl space-y-6">
        <h1 className="text-lg font-medium">Writing</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Mirrored from{" "}
          <a href={SUBSTACK_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
            my Substack
          </a>
          , where you can subscribe, like and comment.
        </p>
        <ul className="space-y-5 text-sm leading-relaxed" data-testid="writing-list">
          {posts.map((post) => (
            <li key={post.id} className="relative">
              {/* Dates hang in the left margin on wider screens, so titles stay
                  in line with the heading; on phones they sit above the title. */}
              <time
                dateTime={post.date}
                className="block whitespace-nowrap text-xs tabular-nums text-muted-foreground sm:absolute sm:right-full sm:top-0 sm:mr-6 sm:text-right sm:leading-[1.4375rem]"
              >
                {formatDate(post.date)}
              </time>
              <Link href={`/writing/${post.slug}`} className={linkClass}>
                {post.title}
              </Link>
              {post.subtitle && <p className="text-muted-foreground">{post.subtitle}</p>}
            </li>
          ))}
        </ul>
        <Link
          href="/"
          className="inline-block text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          ← Home
        </Link>
      </div>
    </main>
  );
}
