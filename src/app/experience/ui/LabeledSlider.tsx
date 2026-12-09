import type { ChangeEvent } from 'react'
import { useCommitOnRelease } from './useCommitOnRelease'

function liveInputProps(value: number, onChange: (value: number) => void) {
  return {
    value,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const next = Number(event.target.value)
      if (Number.isFinite(next)) onChange(next)
    },
  }
}

interface LabeledSliderProps {
  id?: string
  label: string
  description?: string
  value: number
  min: number
  max: number
  step?: number
  className?: string
  /** Calls onChange on release instead of on every drag step. */
  commitOnRelease?: boolean
  onChange: (value: number) => void
}

export function LabeledSlider({
  id,
  label,
  description,
  value,
  min,
  max,
  step = 0.01,
  className = 'composer__slider',
  commitOnRelease = false,
  onChange,
}: LabeledSliderProps) {
  const release = useCommitOnRelease(value, onChange)
  const shown = commitOnRelease ? release.draft : value
  const controlProps = commitOnRelease ? release.inputProps : liveInputProps(value, onChange)
  const controlId = id ?? `slider-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  const descriptionId = description ? `${controlId}-description` : undefined
  const valueText = max <= 1 ? `${Math.round(shown * 100)}%` : `${Math.round(shown)}`
  return (
    <label className={className} htmlFor={controlId}>
      <span>
        {label}
        {description && <small id={descriptionId}>{description}</small>}
      </span>
      <input
        id={controlId}
        type="range"
        min={min}
        max={max}
        step={step}
        aria-valuetext={valueText}
        aria-describedby={descriptionId}
        {...controlProps}
      />
      <span className="composer__slider-val">{valueText}</span>
    </label>
  )
}
