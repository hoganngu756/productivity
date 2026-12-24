import { returnTo } from '../../../lib/scrollMemory';
import { decodeId, useAddress } from '../../../lib/useAddress';

export const LIST_HREF = '#/leetcode';
export const problemHref = (id: string) => `${LIST_HREF}/${encodeURIComponent(id)}`;

const DELETED = 'deleted';

/** Which problem is open, from the address, or what was deleted. Neither is the list. */
export function useOpenProblem() {
  const [path, goToPath] = useAddress(LIST_HREF);
  const goTo = (id: string | null) => {
    if (id === null) returnTo(LIST_HREF);
    goToPath(id === null ? '' : encodeURIComponent(id));
  };
  const onDeleted = path === DELETED;
  return { openId: path && !onDeleted ? decodeId(path) : null, onDeleted, goTo, goToDeleted: () => goToPath(DELETED) };
}
