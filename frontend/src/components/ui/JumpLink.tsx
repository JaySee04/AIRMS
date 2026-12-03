'use client';

// An in-page jump that does not write history (§170). A bare <a href="#x">
// pushes a hash entry, so after one jump the browser's Back stayed on the same
// record instead of leaving the drill-down — §163's "push for a drill-down so
// BACK steps out of it", undone by a link. The href stays for no-JS and for
// "open in new tab"; the click scrolls instead of navigating.
export default function JumpLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <a
      href={`#${to}`}
      className="jump-link"
      onClick={(e) => {
        const target = document.getElementById(to);
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }}
    >
      {children}
    </a>
  );
}
