import { useRef } from 'react';

// Tap a column to pick it, or drag sideways to scrub. Vertical drags still scroll the page.
export function useScrub(count, selected, onSelect) {
  const drag = useRef(null);
  const indexAt = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    return Math.min(count - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * count)));
  };
  return {
    tabIndex: 0,
    role: 'slider',
    'aria-valuemin': 1,
    'aria-valuemax': count,
    'aria-valuenow': (selected ?? count - 1) + 1,
    style: { touchAction: 'pan-y' },
    onPointerDown: (e) => { drag.current = { x: e.clientX, moved: false }; },
    onPointerMove: (e) => {
      if (!drag.current || !(e.buttons & 1)) return;
      if (Math.abs(e.clientX - drag.current.x) > 6) drag.current.moved = true;
      if (drag.current.moved) onSelect(indexAt(e));
    },
    onPointerCancel: () => { drag.current = null; },
    onClick: (e) => {
      const moved = drag.current?.moved;
      drag.current = null;
      if (moved) return;
      const i = indexAt(e);
      onSelect(i === selected ? null : i);
    },
    onKeyDown: (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (step) { e.preventDefault(); onSelect(Math.min(count - 1, Math.max(0, (selected ?? count - 1) + step))); }
      if (e.key === 'Escape') onSelect(null);
    },
  };
}
