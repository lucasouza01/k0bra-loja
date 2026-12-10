/**
 * Copy text with no dialog, trying every way at once inside the tap:
 * 1. the Clipboard API, started synchronously (keeps the user gesture);
 * 2. execCommand("copy") with a `copy` listener that sets the text itself (works
 *    even when the selection doesn't) over a selected, read-only textarea
 *    (iPhone needs the range selection).
 * Succeeds if either works. Never opens a prompt.
 */
export function copyText(text: string): Promise<boolean> {
  let api: Promise<boolean> = Promise.resolve(false);
  try {
    if (navigator.clipboard?.writeText)
      api = navigator.clipboard.writeText(text).then(
        () => true,
        () => false,
      );
  } catch {
    /* the old way below */
  }
  return legacyCopy(text) ? Promise.resolve(true) : api;
}

function legacyCopy(text: string): boolean {
  const active = document.activeElement as HTMLElement | null;
  const onCopy = (e: ClipboardEvent) => {
    e.clipboardData?.setData("text/plain", text);
    e.preventDefault();
  };
  const ta = document.createElement("textarea");
  let ok = false;
  try {
    ta.value = text;
    ta.readOnly = true; // no keyboard on phones
    ta.contentEditable = "true";
    ta.setAttribute("aria-hidden", "true");
    ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0";
    document.body.appendChild(ta);
    ta.focus({ preventScroll: true });
    ta.select();
    const range = document.createRange();
    range.selectNodeContents(ta);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    ta.setSelectionRange(0, text.length);
    document.addEventListener("copy", onCopy, true);
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  } finally {
    document.removeEventListener("copy", onCopy, true);
    ta.remove();
    window.getSelection()?.removeAllRanges();
    active?.focus?.({ preventScroll: true });
  }
  return ok;
}
