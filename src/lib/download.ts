/** Hands a file, or text as JSON, to the browser to save. */
export function download(name: string, content: string | Blob) {
  const url = URL.createObjectURL(typeof content === 'string' ? new Blob([content], { type: 'application/json' }) : content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Later, so the browser has started reading it.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
