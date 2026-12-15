interface Props {
  label: string
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  unit?: string
  hint?: string
}

export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  unit,
  hint,
}: Props) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {unit ? <span className="field-unit">{unit}</span> : null}
      </span>
      <input
        type="number"
        className="field-input"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const n = e.target.valueAsNumber
          onChange(Number.isFinite(n) ? n : 0)
        }}
      />
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  )
}
