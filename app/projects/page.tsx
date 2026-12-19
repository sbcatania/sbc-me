import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Projects · Sam Catania",
  description: "Projects by Sam Catania, coming soon",
};

export default function Projects() {
  return (
    <main className="bio-page flex min-h-screen items-center justify-center px-6 font-mono bg-background text-foreground">
      <div className="page-enter w-full max-w-xl space-y-6">
        <h1 className="text-lg font-medium">Projects</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Still putting this together. Check back soon.
        </p>
        <Link
          href="/"
          className="inline-block text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          ← Sam Catania
        </Link>
      </div>
    </main>
  );
}
