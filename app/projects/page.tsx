import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Projects · Sam Catania",
  description: "What Sam Catania is making and working on",
};

type Project = {
  name: string;
  description: string;
  href?: string;
};

// Kept short on purpose: only things Sam is happy to show publicly.
const sections: { title: string; projects: Project[] }[] = [
  {
    title: "now",
    projects: [
      {
        name: "Systems",
        href: "https://systems.sbc.me",
        description: "Tools for thinking in stocks and flows, and for spotting the change that matters most.",
      },
      {
        name: "Personal software & agents",
        description: "Small apps and agents I build for myself and the people around me.",
      },
      {
        name: "Writing",
        href: "https://substack.com/@samcat",
        description: "Essays and notes, on Substack.",
      },
      {
        name: "Booth",
        href: "https://booth.sbc.me",
        description: "I'm learning to DJ, so I built the lessons I wanted: drills, two decks and a mashup lab.",
      },
      {
        name: "Art & house projects",
        description: "Making things by hand, and fixing things up around the house.",
      },
    ],
  },
  {
    title: "before",
    projects: [
      {
        name: "Hive",
        href: "https://hive.sbc.me",
        description: "The board game Hive: play the computer, pass-and-play, or online with a friend.",
      },
    ],
  },
];

const linkClass =
  "text-foreground underline underline-offset-2 hover:text-muted-foreground transition-colors";

export default function Projects() {
  return (
    <main className="bio-page flex min-h-screen items-center justify-center px-6 py-16 font-mono bg-background text-foreground">
      <div className="page-enter w-full max-w-xl space-y-8">
        <h1 className="text-lg font-medium">Projects</h1>
        {sections.map((section) => (
          <section key={section.title} className="space-y-4">
            <h2 className="text-xs uppercase tracking-wider text-muted-foreground/70">
              {section.title}
            </h2>
            <ul className="space-y-4 text-sm leading-relaxed">
              {section.projects.map((project) => (
                <li key={project.name}>
                  {project.href ? (
                    <a
                      href={project.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={linkClass}
                    >
                      {project.name}
                    </a>
                  ) : (
                    <span className="text-foreground">{project.name}</span>
                  )}
                  <p className="text-muted-foreground">{project.description}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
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
