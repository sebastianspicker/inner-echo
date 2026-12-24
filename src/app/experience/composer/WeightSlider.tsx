import { cssVariable } from '../ui/SeamSlider'
import { useCommitOnRelease } from '../ui/useCommitOnRelease'
import { MIN_WEIGHT } from './selection'

interface WeightSliderProps {
  /** What is weighted; names the slider for assistive technology. */
  name: string
  /** Visible label; the name itself where the slider stands on its own. */
  label?: string
  weight: number
  onWeight: (weight: number) => void
}

export function WeightSlider({ name, label = 'Weight', weight, onWeight }: WeightSliderProps) {
  const { draft, inputProps } = useCommitOnRelease(weight, onWeight)
  return (
    <label className="composer__slider">
      <span>{label}</span>
      <input
        type="range"
        min={MIN_WEIGHT}
        max={1}
        step={0.01}
        aria-label={`Weight for ${name}`}
        style={cssVariable('--fill', draft)}
        {...inputProps}
      />
      <span className="composer__slider-val">{Math.round(draft * 100)}%</span>
    </label>
  )
}
