import { useEffect, useState, type ReactNode } from "react";

/** Compact Operate-mode toggle switch backed by CSS tokens. */
export function TgSwitch({
  checked,
  onChange,
  label,
  disabled = false,
  size = "md",
}: {
  checked: boolean;
  onChange(next: boolean): void;
  label: string;
  disabled?: boolean;
  size?: "sm" | "md";
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`tg-switch ${size === "sm" ? "tg-switch--sm" : ""} ${checked ? "tg-switch--on" : ""}`}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
    >
      <span className="tg-switch-thumb" aria-hidden="true" />
    </button>
  );
}

/** Shared segmented switcher for compact choices across modules. */
export function TgSegmented<T extends string>({
  value,
  options,
  onChange,
  label,
  className = "",
  disabled = false,
  radio = false,
}: {
  disabled?: boolean;
  radio?: boolean;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange(value: T): void;
  label?: string;
  className?: string;
}) {
  return (
    <div className={`tg-seg ${className}`.trim()} role={radio ? "radiogroup" : "tablist"} aria-label={label}>
      {options.map((opt, index) => (
        <button
          key={opt.value}
          type="button"
          role={radio ? "radio" : "tab"}
          aria-selected={radio ? undefined : value === opt.value}
          aria-checked={radio ? value === opt.value : undefined}
          disabled={disabled}
          tabIndex={value === opt.value || (index === 0 && !options.some(item => item.value === value)) ? 0 : -1}
          onKeyDown={(e) => {
            const last = options.length - 1;
            let next: number;
            switch (e.key) {
              case "Home": next = 0; break;
              case "End": next = last; break;
              case "ArrowLeft":
              case "ArrowUp": next = index === 0 ? last : index - 1; break;
              case "ArrowRight":
              case "ArrowDown": next = index === last ? 0 : index + 1; break;
              default: return;
            }
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.parentElement?.querySelectorAll("button")[next]?.focus();
            onChange(options[next].value);
          }}
          className={`tg-seg-btn ${value === opt.value ? "tg-seg-btn--on" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            onChange(opt.value);
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/** Quiet, purposeful empty state without heavy dashed boxes. */
export function TgEmptyState({
  icon,
  title,
  hint,
  actions,
}: {
  icon?: ReactNode;
  title: string;
  hint?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="tg-empty">
      {icon && <span className="tg-empty-icon">{icon}</span>}
      <div className="tg-empty-title">{title}</div>
      {hint && <div className="tg-empty-hint">{hint}</div>}
      {actions}
    </div>
  );
}

/**
 * Two-step inline confirm button for destructive clears: first click arms
 * confirmation for 2.6 seconds; second click executes. Prevents accidental data loss.
 */
export function TgConfirmButton({
  label,
  confirmLabel,
  title,
  className = "",
  onConfirm,
}: {
  label: string;
  confirmLabel: string;
  title?: string;
  className?: string;
  onConfirm(): void;
}) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 2600);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      title={title}
      className={`${className} ${armed ? "tg-btn--danger" : ""}`.trim()}
      onClick={(e) => {
        e.stopPropagation();
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
        }
      }}
      onBlur={() => setArmed(false)}
    >
      {armed ? confirmLabel : label}
    </button>
  );
}
