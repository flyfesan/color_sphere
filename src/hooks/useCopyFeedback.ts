import { useEffect, useState } from "react";
import { copyText } from "../lib/clipboard";

const FEEDBACK_MS = 1600;

/**
 * Copies text with the clipboard util and exposes a short-lived `copied`
 * flag so plain buttons can show "Copied!" feedback without a wrapper.
 */
export function useCopyFeedback(text: string) {
  // Remember which text was copied so feedback resets when the text changes
  // (e.g. a new color is picked before the timer fires).
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const copied = copiedText === text;

  useEffect(() => {
    if (copiedText === null) return undefined;
    const timer = window.setTimeout(() => setCopiedText(null), FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [copiedText]);

  const copy = async (value: string) => {
    if (await copyText(value)) setCopiedText(value);
  };

  return { copied, copy };
}
