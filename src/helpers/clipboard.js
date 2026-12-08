// Copy with a hidden textarea and execCommand: works where the Clipboard API
// is missing or blocked, e.g. in the embed iframe when the host page does not
// allow clipboard-write.
const copyWithTextarea = text => {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top      = '0';
  area.style.opacity  = '0';
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(area);
  }
};

/** Puts text on the clipboard. Resolves with whether it worked. */
export const copyText = async text => {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Blocked (insecure page, iframe without permission): try the old way.
    }
  }

  return copyWithTextarea(text);
};
