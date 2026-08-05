import { ButtonHTMLAttributes, forwardRef } from "react";

export type ButtonVariant = "primary" | "secondary";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = solid accent fill, reserved for singular top-level actions.
   *  secondary = bordered/ghost, for high-frequency in-context choices. */
  variant?: ButtonVariant;
  /** secondary-only: switches the border to `success`, the chosen/confirmed
   *  state used by Stage Gate/poll option buttons and the Override control. */
  selected?: boolean;
}

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-[length:var(--radius-full)] px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none";

const PRIMARY = "bg-accent text-surface-base";
const SECONDARY_BASE = "bg-transparent text-text-primary border";

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    { variant = "primary", selected = false, className, type = "button", ...props },
    ref
  ) {
    const variantClass =
      variant === "primary"
        ? PRIMARY
        : `${SECONDARY_BASE} ${selected ? "border-success" : "border-line hover:border-success"}`;

    return (
      <button
        ref={ref}
        type={type}
        data-variant={variant}
        data-selected={variant === "secondary" ? selected : undefined}
        className={[BASE, variantClass, className].filter(Boolean).join(" ")}
        {...props}
      />
    );
  }
);
