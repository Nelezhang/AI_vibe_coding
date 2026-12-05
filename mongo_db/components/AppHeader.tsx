import Link from "next/link";

export function AppHeader() {
  return (
    <header className="topbar">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">✓</span>
        <span className="brand-name">Daymark</span>
      </Link>
      <nav className="top-nav" aria-label="Main navigation">
        <Link href="/">My lists</Link>
        <Link href="/settings">Appearance</Link>
      </nav>
    </header>
  );
}
