import { ThemeToggle } from './components/ThemeToggle';
import { useTheme } from './hooks/useTheme';
import {
  OWNER_NAME,
  HERO_PREFIX,
  HERO_PROJECT,
  INTRO_PARAGRAPHS,
  CTA_LABEL,
  CTA_HREF,
  CORNER_LABEL,
  CORNER_HREF,
  FOOTER_NOTE,
  PROFILE_LINKS,
  DEFAULT_THEME,
} from './content';

/**
 * Static landing shell (design D6). No data lifecycle, no error state — the
 * page is content constants (src/content.ts) plus the theme toggle. If this
 * renders, it is correct: there is nothing that can fail closed anymore.
 */
export default function App() {
  const { theme, toggleTheme } = useTheme(DEFAULT_THEME);

  return (
    <div className="shell">
      <header className="topbar">
        <span className="owner-name">{OWNER_NAME}</span>
        <div className="topbar-actions">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <a className="source-link" href={CORNER_HREF} target="_blank" rel="noopener noreferrer">
            {CORNER_LABEL}
          </a>
        </div>
      </header>

      <main className="content">
        <section className="hero" aria-label="About sentinel-ops">
          <h1 className="hero-line">
            {HERO_PREFIX} <span className="hero-project">{HERO_PROJECT}.</span>
          </h1>
          {INTRO_PARAGRAPHS.map((paragraph) => (
            <p key={paragraph} className="intro">
              {paragraph}
            </p>
          ))}
          <a className="cta" href={CTA_HREF} target="_blank" rel="noopener noreferrer">
            {CTA_LABEL}
          </a>
        </section>
      </main>

      <footer className="footer">
        <span>{FOOTER_NOTE}</span>
        <nav className="footer-links" aria-label="Profiles">
          {PROFILE_LINKS.map(({ label, href }) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          ))}
        </nav>
      </footer>
    </div>
  );
}