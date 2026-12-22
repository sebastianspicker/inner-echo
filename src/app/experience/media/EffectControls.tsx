import type { Profile } from '../../../domain/experience/schema'
import { resolveProfileControls, type ResolvedControl } from '../profile/controls'
import { LabeledSlider } from '../ui/LabeledSlider'
import { ToggleField } from '../ui/ToggleField'
import { DEBUG_UI_ENABLED } from '../workspace/presentation'

interface EffectControlsProps {
  profile: Profile | null
  stressMode: boolean
  reducedMotion: boolean
  controlValues: Record<string, number | boolean>
  onStressModeChange: (v: boolean) => void
  onControlValueChange: (controlId: string, value: number | boolean) => void
}

/** Rates are in hertz: a percentage would be wrong even where the range happens to end below 1. */
function usesNaturalUnit(target: string | undefined): boolean {
  return /(?:speed|rate|_hz)$/.test(target ?? '')
}

const ResolvedEffectControl = ({
  control,
  props,
}: {
  control: ResolvedControl
  props: EffectControlsProps
}) => {
  const value = props.controlValues[control.paramKey] ?? control.defaultValue
  const onChange = (next: number | boolean) => props.onControlValueChange(control.control.id, next)

  if (control.control.type === 'slider') {
    return (
      <LabeledSlider
        className="ie-control ie-control--range"
        label={control.control.label ?? control.control.id}
        min={control.control.min ?? 0}
        max={control.control.max ?? 1}
        step={control.control.step ?? 0.01}
        value={typeof value === 'number' ? value : 0}
        valueFormat={usesNaturalUnit(control.control.target) ? 'number' : undefined}
        onChange={onChange}
      />
    )
  }

  return (
    <ToggleField
      className="ie-control ie-control--toggle"
      label={control.control.label ?? control.control.id}
      checked={value === true}
      onChange={onChange}
    />
  )
}

function ProfileEffectControls(props: EffectControlsProps) {
  const controls = props.profile ? resolveProfileControls(props.profile, props.reducedMotion) : []
  if (controls.length === 0) {
    return <p className="ie-hint">This profile has no additional controls.</p>
  }
  return controls.map((control) => (
    <ResolvedEffectControl key={control.control.id} control={control} props={props} />
  ))
}

export function EffectControls(props: EffectControlsProps) {
  return (
    <details className="ie-panelSection ie-panelSection--effects">
      <summary className="ie-summary">Controls</summary>
      <div className="ie-panelBody">
        <fieldset className="ie-controlGroup">
          <legend className="sr-only">Effect controls</legend>
          <ProfileEffectControls {...props} />
          {DEBUG_UI_ENABLED && (
            <ToggleField
              className="ie-control ie-control--toggle"
              label="Stress Mode (test FPS guard)"
              checked={props.stressMode}
              onChange={props.onStressModeChange}
            />
          )}
          {DEBUG_UI_ENABLED && (
            <p id="stress-mode-desc" className="ie-controlHint">
              Simulates load to trigger resolution scale-down when FPS &lt; 30.
            </p>
          )}
        </fieldset>
      </div>
    </details>
  )
}
