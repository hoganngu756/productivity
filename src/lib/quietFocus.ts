/** The last thing used was the mouse, or a finger. */
let pointing = false;
let quiet = false;
window.addEventListener('pointerdown', () => void (pointing = true), true);
window.addEventListener('keydown', () => void (pointing = false), true);
window.addEventListener('focusin', () => void (quiet = pointing), true);
// Only now, as the browser shows the focus from the first key on, which can't be meant for what you didn't see yet.
window.addEventListener('keyup', () => void (quiet = false), true);

/** Whether the focus was left somewhere by a click, such as on the button of a menu, where nothing shows it. */
export const isQuietFocus = () => quiet;
