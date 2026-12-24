import type { CSSProperties } from 'react'

/** Custom properties for a picture or slider. React sets them through CSSOM, which the CSP allows. */
export function cssVariable(name: `--${string}`, share: number): CSSProperties {
  return { [name]: `${Math.round(share * 1000) / 10}%` } as CSSProperties
}

interface SeamSliderProps {
  id: string
  label: string
  /** Share of the picture, from the left, that is shown without effects. */
  value: number
  onChange: (value: number) => void
}

/** Moves the seam: left of it the picture as it is, right of it the picture with effects. */
export function SeamSlider({ id, label, value, onChange }: SeamSliderProps) {
  const percent = Math.round(value * 100)
  return (
    <label className="ie-seam" htmlFor={id}>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={1}
        value={percent}
        aria-valuetext={`${percent}% plain, ${100 - percent}% with effects`}
        onChange={(event) => onChange(Number(event.target.value) / 100)}
      />
      <span>{label}</span>
    </label>
  )
}
