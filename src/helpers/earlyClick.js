// A server-rendered page is visible before it works: the browser still loads scripts and asks Keycloak about the
// user before hydrateRoot, and React knows nothing of a click made until then. So the server page carries a small
// script that remembers the last click, and the client repeats it once React is in place.
// Only clicks inside #root count: the rest of the page (the cookie banner, for example) has its own handlers, which
// work already and would run twice.
export const EARLY_CLICK_JS =
  'window.__onEarlyClick=function(e){' +
  'var r=document.getElementById("root");if(r&&r.contains(e.target))window.__earlyClick=e};' +
  'document.addEventListener("click",window.__onEarlyClick,true);';

export const EARLY_CLICK_SCRIPT = `<script>${EARLY_CLICK_JS}</script>`;

// The browser handles these itself, without React: a repeated click would act twice.
const NATIVE = 'a[href], input, textarea, select, label, summary, video, audio, form';

// Call right after hydrateRoot: from there React hydrates what is clicked on demand.
export const replayEarlyClick = () => {
  const click = window.__earlyClick;
  document.removeEventListener('click', window.__onEarlyClick, true);
  delete window.__earlyClick;
  delete window.__onEarlyClick;

  const target = click?.target;
  if (!target?.isConnected || target.closest?.(NATIVE)) return;

  target.dispatchEvent(new MouseEvent('click', {
    bubbles   : true,
    cancelable: true,
    clientX   : click.clientX,
    clientY   : click.clientY,
    button    : click.button,
    ctrlKey   : click.ctrlKey,
    metaKey   : click.metaKey,
    shiftKey  : click.shiftKey,
    altKey    : click.altKey
  }));
};
