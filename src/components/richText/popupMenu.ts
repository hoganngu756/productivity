import type { SuggestionProps } from '@tiptap/suggestion';

let menus = 0;

/**
 * The list that opens under the cursor after typing @ or /. Focus stays in the text, so arrow keys and Enter come
 * in through `onKeyDown`.
 */
export function popupMenu<T>(textbox: HTMLElement, label: string, describe: (item: T) => { title: string; detail?: string }) {
  const list = document.createElement('ul');
  list.className = 'popup-menu';
  list.id = `popup-menu-${++menus}`;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', label);
  let props: SuggestionProps<T, T> | null = null;
  let selected = 0;
  let unmount: (() => void) | null = null;

  const close = () => {
    if (!unmount) return;
    unmount();
    unmount = null;
    textbox.removeAttribute('aria-controls');
    textbox.removeAttribute('aria-activedescendant');
  };
  const draw = () => {
    if (!props?.items.length) return close();
    list.replaceChildren(
      ...props.items.map((item, i) => {
        const { title, detail } = describe(item);
        const option = document.createElement('li');
        option.id = `${list.id}-${i}`;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', String(i === selected));
        option.append(Object.assign(document.createElement('span'), { textContent: title }));
        if (detail) {
          option.append(
            Object.assign(document.createElement('span'), { className: 'popup-menu__detail', textContent: detail }),
          );
        }
        // Keeps the cursor in the text.
        option.addEventListener('mousedown', (e) => e.preventDefault());
        option.addEventListener('click', () => props?.command(item));
        return option;
      }),
    );
    unmount ??= props.mount(list);
    textbox.setAttribute('aria-controls', list.id);
    textbox.setAttribute('aria-activedescendant', `${list.id}-${selected}`);
    list.children[selected].scrollIntoView?.({ block: 'nearest' });
  };

  return {
    onUpdate(next: SuggestionProps<T, T>) {
      // The results follow in a moment; until then the last ones stay.
      if (next.loading) return;
      props = next;
      selected = 0;
      draw();
    },
    onKeyDown({ event }: { event: KeyboardEvent }) {
      if (!unmount || !props) return false;
      const count = props.items.length;
      if (event.key === 'ArrowDown') selected = (selected + 1) % count;
      else if (event.key === 'ArrowUp') selected = (selected + count - 1) % count;
      else if (event.key === 'Enter' || event.key === 'Tab') {
        props.command(props.items[selected]);
        return true;
      } else return false;
      draw();
      return true;
    },
    onExit() {
      close();
      props = null;
    },
  };
}
