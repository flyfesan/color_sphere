import { useEffect, useState } from "react";
import { copyText } from "../../lib/clipboard";
import "./CopyButton.css";

export interface CopyButtonProps {
  /** Text written to the clipboard when pressed. */
  text: string;
  /** Button label, replaced by "Copied!" briefly after a successful copy. */
  label?: string;
  /** Accessible name when the visible label alone is ambiguous. */
  ariaLabel?: string;
  /** Extra class names for contextual styles (sizing, flex behaviour). */
  className?: string;
}

export default function CopyButton({
  text,
  label = "Copy",
  ariaLabel,
  className,
}: CopyButtonProps) {
  // Remember which text was copied so the feedback resets by itself when the
  // text changes (e.g. a new color is picked before the timer fires).
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const copied = copiedText === text;

  useEffect(() => {
    if (copiedText === null) return undefined;
    const timer = window.setTimeout(() => setCopiedText(null), 1600);
    return () => window.clearTimeout(timer);
  }, [copiedText]);

  const handleCopy = async () => {
    if (await copyText(text)) setCopiedText(text);
  };

  return (
    <button
      type="button"
      className={className ? `copy-button ${className}` : "copy-button"}
      onClick={handleCopy}
      aria-label={ariaLabel}
      aria-live="polite"
    >
      {copied ? "Copied!" : label}
    </button>
  );
}
