import { useEffect, useState, type ChangeEvent } from 'react'
import { formatHsl, formatRgb, normalizeHex } from '../lib/color'
import ColorSphere from './ColorSphere'
import './ColorPicker.css'

const DEFAULT_SWATCHES = [
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#22c55e',
  '#14b8a6',
  '#3b82f6',
  '#6366f1',
  '#7c3aed',
  '#d946ef',
  '#ec4899',
]

export interface ColorPickerProps {
  /** Current color as a hex string (`#rgb` or `#rrggbb`). */
  color: string
  /** Called with a normalized lowercase `#rrggbb` value. */
  onChange?: (hex: string) => void
  /** Preset hex colors shown at the bottom; pass `[]` to hide. */
  swatches?: readonly string[]
  /** Accessible name for the component group. */
  label?: string
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Clipboard API is unavailable on insecure origins; fall back to a
    // temporary, off-screen textarea.
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    textarea.remove()
    return ok
  }
}

export default function ColorPicker({
  color,
  onChange,
  swatches = DEFAULT_SWATCHES,
  label = 'Color picker',
}: ColorPickerProps) {
  const hex = normalizeHex(color) ?? '#000000'

  const [hexDraft, setHexDraft] = useState(hex)
  const [draftSource, setDraftSource] = useState(hex)
  const [copied, setCopied] = useState(false)

  // When the color changes from outside the hex field (globe, swatches,
  // parent), reset the field to match. Adjusting state during render avoids
  // an extra effect pass; React re-renders immediately before committing.
  if (draftSource !== hex) {
    setDraftSource(hex)
    setHexDraft(hex)
  }

  useEffect(() => {
    if (!copied) return undefined
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  const handleHexChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value
    setHexDraft(raw)

    const normalized = normalizeHex(raw)
    if (normalized && normalized !== hex) {
      onChange?.(normalized)
    }
  }

  const handleHexBlur = () => {
    setHexDraft(hex)
  }

  const handleCopy = async () => {
    const ok = await copyText(hex)
    if (ok) setCopied(true)
  }

  const hexIsValid = normalizeHex(hexDraft) !== null

  return (
    <div className="color-picker" role="group" aria-label={label}>
      <ColorSphere color={hex} onChange={onChange} />

      <div className="cp-controls">
        <span
          className="cp-chip"
          style={{ background: hex }}
          role="img"
          aria-label={`Current color preview: ${hex}`}
        />

        <label className="cp-hex">
          <span className="cp-label">Hex</span>
          <input
            className="cp-hex-input"
            type="text"
            value={hexDraft}
            onChange={handleHexChange}
            onBlur={handleHexBlur}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur()
              } else if (event.key === 'Escape') {
                setHexDraft(hex)
                event.currentTarget.blur()
              }
            }}
            placeholder="#7c3aed"
            maxLength={7}
            spellCheck="false"
            autoComplete="off"
            autoCapitalize="off"
            aria-invalid={!hexIsValid}
          />
        </label>

        <button
          type="button"
          className="cp-copy"
          onClick={handleCopy}
          aria-live="polite"
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>

      <dl className="cp-values">
        <div>
          <dt>RGB</dt>
          <dd>{formatRgb(hex)}</dd>
        </div>
        <div>
          <dt>HSL</dt>
          <dd>{formatHsl(hex)}</dd>
        </div>
      </dl>

      {swatches.length > 0 && (
        <div className="cp-swatches">
          <span className="cp-label">Presets</span>
          <div className="cp-swatch-list">
            {swatches.map((swatch) => {
              const normalized = normalizeHex(swatch)
              if (!normalized) return null
              const isActive = normalized === hex

              return (
                <button
                  key={normalized}
                  type="button"
                  className="cp-swatch"
                  style={{ background: normalized }}
                  aria-label={`Use ${normalized}`}
                  aria-pressed={isActive}
                  title={normalized}
                  onClick={() => onChange?.(normalized)}
                />
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
