import { returnTo } from '../lib/scrollMemory';

export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <a className="page__back" href={href} onClick={() => returnTo(href)}>
      <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
        <path d="M6.5 2 3.5 5l3 3" />
      </svg>
      {children}
    </a>
  );
}
