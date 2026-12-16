// A server-rendered page is visible before it works: the browser still loads scripts and asks Keycloak about the
// user before hydrateRoot, and React knows nothing of a click made until then. So the server page carries a small
// script that remembers the last click, and the client repeats it once React is in place.
export const EARLY_CLICK_JS =
  'window.__onEarlyClick=function(e){window.__earlyClick=e};' +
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
    clientY   : click.clientY
  }));
};
