import type { ChangeEvent } from 'react'
import { cssVariable } from './SeamSlider'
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

function stepDecimals(step: number): number {
  return String(step).split('.')[1]?.length ?? 0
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
  /** Defaults to a percentage for ranges up to 1 and to the plain number otherwise. */
  valueFormat?: 'percent' | 'number'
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
  valueFormat = max <= 1 ? 'percent' : 'number',
  commitOnRelease = false,
  onChange,
}: LabeledSliderProps) {
  const release = useCommitOnRelease(value, onChange)
  const shown = commitOnRelease ? release.draft : value
  const controlProps = commitOnRelease ? release.inputProps : liveInputProps(value, onChange)
  const controlId = id ?? `slider-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  const descriptionId = description ? `${controlId}-description` : undefined
  const valueText =
    valueFormat === 'percent' ? `${Math.round(shown * 100)}%` : shown.toFixed(stepDecimals(step))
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
        style={cssVariable('--fill', max > min ? (shown - min) / (max - min) : 0)}
        {...controlProps}
      />
      <span className="composer__slider-val">{valueText}</span>
    </label>
  )
}
