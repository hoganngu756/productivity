export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Later, so the browser has started reading it.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
