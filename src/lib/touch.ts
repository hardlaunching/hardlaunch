// Phones and touch screens. A finger's scroll is drawn by the browser on its own,
// ahead of any script, so what a script moves along with it trails and stutters.
// On these, scrolling only sets things off (the logo in Logo.tsx, the tagline in
// Tagline.tsx). The same query is in styles.css.
export const TOUCH = "(max-width: 899px), (hover: none)";
