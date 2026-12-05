import Link from "next/link";

export default function NotFound() {
  return (
    <section className="empty-panel">
      <p className="eyebrow">Not found</p>
      <h1>This page wandered off.</h1>
      <p>It may have moved, or the link may be out of date.</p>
      <Link className="button" href="/">Back to your lists</Link>
    </section>
  );
}
