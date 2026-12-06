import Link from "next/link";
import { BookOpen, Github } from "lucide-react";
import { FUNDING_HREF } from "@/lib/funding-config";

/** Where the project lives outside the app. Moved here from the side menu's foot. */
const SOCIALS = [
  {
    name: "X",
    href: "https://x.com/liquidterminal",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  { name: "GitHub", href: "https://github.com/Liquid-Terminal", icon: <Github className="h-4 w-4" aria-hidden="true" /> },
  { name: "Documentation", href: "https://liquid-terminal.gitbook.io/liquid-terminal", icon: <BookOpen className="h-4 w-4" aria-hidden="true" /> },
];

const LINK = "px-2.5 py-1 rounded-md hover:bg-surface-2 hover:text-text-primary transition-colors";

export function LegalFooter() {
  return (
    <footer className="relative z-10 mt-16 border-t border-border-subtle">
      <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-text-tertiary">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <p>© {new Date().getFullYear()} Liquid Terminal. All rights reserved.</p>
          <ul className="flex items-center gap-0.5">
            {SOCIALS.map((social) => (
              <li key={social.name}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.name}
                  title={social.name}
                  className="grid h-8 w-8 place-items-center rounded-md hover:bg-surface-2 hover:text-brand transition-colors"
                >
                  {social.icon}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <nav className="flex items-center gap-1">
          <Link href={FUNDING_HREF} className={LINK}>Support</Link>
          <span className="text-text-tertiary/50">·</span>
          <Link href="/legal/terms" className={LINK}>Terms</Link>
          <span className="text-text-tertiary/50">·</span>
          <Link href="/legal/privacy" className={LINK}>Privacy</Link>
          <span className="text-text-tertiary/50">·</span>
          <Link href="/legal/disclaimer" className={LINK}>Disclaimer</Link>
        </nav>
      </div>
    </footer>
  );
}
