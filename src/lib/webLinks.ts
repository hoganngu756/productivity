export interface WebLink {
  /** From one place in the text up to another. */
  from: number;
  to: number;
  href: string;
}

/** Up to the next one, if a comma or the like is all there is between them. */
const ADDRESS = /(?:(?<!\w)https?:\/\/|(?<![\w@./-])www\.)(?:(?![,;]+(?:https?:\/\/|www\.))[^\s<>"“”|`])+/gi;
const PAIRS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

/** Without what ends the sentence it is in, or the brackets around it. */
function trimmed(address: string): string {
  const count = (letter: string) => address.split(letter).length - 1;
  const unopened = Object.fromEntries(Object.entries(PAIRS).map(([close, open]) => [close, count(close) - count(open)]));
  let end = address.length;
  for (; end > 0; end--) {
    const last = address[end - 1];
    if (unopened[last] > 0) unopened[last]--;
    else if (!/[.,;:!?'’*…。，、]/.test(last)) break;
  }
  return address.slice(0, end);
}

/** Not with `URL.canParse`, which browsers from before the end of 2023 don't have. */
function parsed(address: string): URL | null {
  try {
    return new URL(address);
  } catch {
    return null;
  }
}

/** The web addresses in a text: those that start with http://, https:// or www. */
export function webLinks(text: string): WebLink[] {
  return [...text.matchAll(ADDRESS)].flatMap((match) => {
    const address = trimmed(match[0]);
    const url = parsed(/^www\./i.test(address) ? `https://${address}` : address);
    // Without a dot, it's still being typed.
    if (!url || !/[^.]\.[^.]|^localhost$/.test(url.hostname)) return [];
    return [{ from: match.index, to: match.index + address.length, href: url.href }];
  });
}

/** In a new tab, which learns nothing about this one. */
export const openLink = (href: string) => void window.open(href, '_blank', 'noopener,noreferrer');

const LONGEST = 8;
/** Short names for links: the site, and for those on the same site also where they start to differ. */
export function linkNames(hrefs: readonly string[]): string[] {
  const all = hrefs.map((href) => {
    const url = new URL(href);
    return { host: url.hostname.replace(/^www\./, ''), rest: url.pathname + url.search + url.hash };
  });
  return all.map(({ host, rest }, i) => {
    const others = all.filter((other, j) => j !== i && other.host === host);
    if (others.length === 0) return host;
    let same = 0;
    while (same < rest.length && others.every((other) => other.rest[same] === rest[same])) same++;
    // From the start of that part of it, unless they only differ far into it.
    const slash = Math.max(...['/', '=', '?', '&', '#'].map((mark) => rest.lastIndexOf(mark, Math.max(0, same - 1))));
    const from = same - slash < LONGEST ? slash : same - 1;
    const part = rest.slice(from).replace(/^[/=?&#]/, '');
    return `${host}/${from > 0 ? '…/' : ''}${part.length > LONGEST ? `${part.slice(0, LONGEST)}…` : part}`;
  });
}
