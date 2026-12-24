import { useRef } from 'react';

/** Opens the browser's file dialog and hands over the chosen file's text. Render `input` anywhere. */
export function useFilePicker(label: string, onText: (text: string) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={ref}
      type="file"
      accept=".json,application/json"
      aria-label={label}
      hidden
      onChange={(e) => {
        const file = e.target.files?.[0];
        // So picking the same file again still counts as a change.
        e.target.value = '';
        if (file) void file.text().catch(() => '').then(onText);
      }}
    />
  );
  return { input, open: () => ref.current?.click() };
}
