import { useState, type DragEvent } from 'react';

interface Options {
  /** A private type, so dropping on a text field doesn't insert anything. */
  type: string;
  direction: 'horizontal' | 'vertical';
  count: number;
  onMove: (from: number, to: number) => void;
}

/** Drag to reorder. Spread `dragProps(i)` on each item; `data-drop` says where the dragged one would land. */
export function useDragOrder({ type, direction, count, onMove }: Options) {
  /** The item being dragged, and the gap it would drop into: 0 is before the first item. */
  const [drag, setDrag] = useState<{ from: number; gap: number | null } | null>(null);

  const onDragOver = (e: DragEvent, i: number) => {
    if (!drag) return;
    e.preventDefault();
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const inFirstHalf = direction === 'horizontal' ? e.clientX < left + width / 2 : e.clientY < top + height / 2;
    const gap = inFirstHalf ? i : i + 1;
    if (gap !== drag.gap) setDrag({ ...drag, gap });
  };
  const onDrop = (e: DragEvent) => {
    if (!drag) return;
    e.preventDefault();
    if (drag.gap !== null) {
      // Taking the item out shifts every later gap down by one.
      const to = drag.gap > drag.from ? drag.gap - 1 : drag.gap;
      if (to !== drag.from) onMove(drag.from, to);
    }
    setDrag(null);
  };
  const dropSide = (i: number) => {
    if (!drag || drag.gap === null || drag.gap === drag.from || drag.gap === drag.from + 1) return undefined;
    if (drag.gap === i) return 'before';
    return drag.gap === count && i === count - 1 ? 'after' : undefined;
  };

  return (i: number) => ({
    draggable: count > 1,
    'data-dragging': drag?.from === i || undefined,
    'data-drop': dropSide(i),
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(type, '');
      e.dataTransfer.effectAllowed = 'move';
      setDrag({ from: i, gap: null });
    },
    onDragOver: (e: DragEvent) => onDragOver(e, i),
    onDragLeave: (e: DragEvent) => {
      // Moving onto something inside the item isn't leaving it.
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag((d) => d && { ...d, gap: null });
    },
    onDrop,
    onDragEnd: () => setDrag(null),
  });
}
