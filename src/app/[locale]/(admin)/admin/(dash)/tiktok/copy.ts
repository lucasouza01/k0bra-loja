/**
 * Copy text with no dialog. Runs synchronously inside the tap first (a hidden,
 * read-only textarea + execCommand works on iPhone and in in-app browsers),
 * then falls back to the async Clipboard API. Never opens a prompt.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.readOnly = true; // no keyboard on phones
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none;font-size:16px";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    ta.remove();
    if (ok) return true;
  } catch {
    /* try the Clipboard API */
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
