/**
 * Copies text to the clipboard with the async Clipboard API.
 * Returns false when the browser denies or doesn't support clipboard access.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
