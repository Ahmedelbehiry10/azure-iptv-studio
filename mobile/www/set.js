/* Whether this is a television. It is asked before anything is drawn, so the shell says it in its name. */
export const onTv=!!globalThis.navigator&&(/\bInfinityTV\b/.test(navigator.userAgent)||/[?&]tv\b/.test(globalThis.location?.search||''));
if(onTv)document.documentElement.classList.add('on-tv');
// Boxes tell all kinds of dots. The page is 960 wide on each of them.
if(onTv)document.querySelector('meta[name=viewport]')?.setAttribute('content','width=960');
/** The pages of a television, which are drawn by the views of Android (screens.js). The rest of the app calls them where it would paint a page. */
export const tv={};
