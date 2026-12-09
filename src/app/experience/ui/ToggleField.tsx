interface ToggleFieldProps {
  id?: string
  label: string
  description?: string
  checked: boolean
  className: string
  onChange: (checked: boolean) => void
}

export function ToggleField({
  id,
  label,
  description,
  checked,
  className,
  onChange,
}: ToggleFieldProps) {
  const controlId = id ?? `toggle-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  const descriptionId = description ? `${controlId}-description` : undefined
  return (
    <label className={className} htmlFor={controlId}>
      <input
        id={controlId}
        type="checkbox"
        checked={checked}
        aria-describedby={descriptionId}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        {label}
        {description && <small id={descriptionId}>{description}</small>}
      </span>
    </label>
  )
}
