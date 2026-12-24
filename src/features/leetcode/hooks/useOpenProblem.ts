import { decodeId, useAddress } from '../../../lib/useAddress';

export const LIST_HREF = '#/leetcode';
export const problemHref = (id: string) => `${LIST_HREF}/${encodeURIComponent(id)}`;

/** Which problem is open, from the address. Null is the list. */
export function useOpenProblem() {
  const [path, goToPath] = useAddress(LIST_HREF);
  const goTo = (id: string | null) => goToPath(id === null ? '' : encodeURIComponent(id));
  return [path ? decodeId(path) : null, goTo] as const;
}
