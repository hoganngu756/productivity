// jsdom doesn't implement modal dialogs; this covers what the app uses.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
    this.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
}
window.scrollTo = () => {};
// Nor layout, which the editor asks about to place its popup.
Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect ??= () => new DOMRect();
// Nor addresses for blobs.
URL.createObjectURL ??= () => 'blob:test';
URL.revokeObjectURL ??= () => {};
