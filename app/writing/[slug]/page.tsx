import type { Metadata } from "next";
import Link from "next/link";
import { Engagement } from "@/components/writing/Engagement";
import { type Comment, formatDate, getPost, getPosts } from "@/lib/substack";

// Only posts that exist on Substack at build time get a page.
export const dynamicParams = false;

export async function generateStaticParams() {
  const posts = await getPosts();
  return posts.length ? posts.map((post) => ({ slug: post.slug })) : [{ slug: "_" }];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = (await getPosts()).find((p) => p.slug === slug);
  if (!post) return {};
  return {
    title: `${post.title} · Sam Catania`,
    description: post.subtitle ?? undefined,
    // Substack is the original; search engines should send readers there.
    alternates: { canonical: post.url },
    openGraph: {
      title: post.title,
      description: post.subtitle ?? undefined,
      type: "article",
      publishedTime: post.date,
      images: post.coverImage ? [post.coverImage] : undefined,
    },
  };
}

const quietLink = "text-muted-foreground hover:text-foreground transition-colors";

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  if (slug === "_") return null;
  const post = await getPost(slug);
  return (
    <main className="bio-page flex min-h-screen justify-center px-6 py-24 font-mono bg-background text-foreground">
      <article className="w-full max-w-xl space-y-8">
        <Link href="/writing" className={`inline-block text-sm ${quietLink}`}>
          ← Writing
        </Link>

        <header className="space-y-2">
          <h1 className="text-lg font-medium leading-snug">{post.title}</h1>
          {post.subtitle && <p className="text-sm leading-relaxed text-muted-foreground">{post.subtitle}</p>}
          <p className="text-xs text-muted-foreground">
            {formatDate(post.date)}
            {" \u00B7 "}
            <a href={post.url} target="_blank" rel="noopener noreferrer" className={quietLink}>
              on Substack ↗
            </a>
          </p>
        </header>

        <div className="writing-body" data-testid="post-body" dangerouslySetInnerHTML={{ __html: post.html }} />

        <footer className="space-y-6 border-t pt-6 text-sm">
          <p className="text-muted-foreground">
            <Engagement likes={post.likes} comments={post.commentCount} />
            {" \u00B7 "}
            <a href={`${post.url}/comments`} target="_blank" rel="noopener noreferrer" className={quietLink}>
              like or comment on Substack ↗
            </a>
          </p>

          {post.comments.length > 0 && (
            <section className="space-y-5" data-testid="comments" aria-label="Comments">
              {post.comments.map((comment) => (
                <CommentItem key={comment.id} comment={comment} />
              ))}
            </section>
          )}
        </footer>
      </article>
    </main>
  );
}

function CommentItem({ comment }: { comment: Comment }) {
  const name = comment.handle ? (
    <a
      href={`https://substack.com/@${comment.handle}`}
      target="_blank"
      rel="noopener noreferrer"
      className="text-foreground hover:text-muted-foreground transition-colors"
    >
      {comment.name}
    </a>
  ) : (
    <span className="text-foreground">{comment.name}</span>
  );
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 text-xs">
        {comment.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={comment.photo} alt="" width={20} height={20} loading="lazy" className="h-5 w-5 rounded-full object-cover" />
        ) : (
          <span className="h-5 w-5 rounded-full bg-muted" aria-hidden />
        )}
        {name}
        <span className="text-muted-foreground">{formatDate(comment.date)}</span>
        {comment.likes > 0 && <span className="text-muted-foreground">{`\u2661 ${comment.likes}`}</span>}
      </div>
      <p className="whitespace-pre-line pl-7 leading-relaxed text-muted-foreground">{comment.body}</p>
      {comment.children.length > 0 && (
        <div className="ml-2.5 space-y-4 border-l pl-4 pt-2">
          {comment.children.map((child) => (
            <CommentItem key={child.id} comment={child} />
          ))}
        </div>
      )}
    </div>
  );
}
