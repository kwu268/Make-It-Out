import { HTMLAttributes, forwardRef } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Makes the card keyboard-focusable with the shared hover/focus border-color
   *  affordance (nav cards, poll cards). Static panels (synthesis row, Stage
   *  Gate bar) should leave this false. */
  interactive?: boolean;
}

const BASE =
  "bg-surface-raised border border-line rounded-[length:var(--radius-md)] hover:border-success focus-visible:border-success";

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { interactive = false, className, ...props },
  ref
) {
  return (
    <div
      ref={ref}
      tabIndex={interactive ? 0 : undefined}
      role={interactive ? "button" : undefined}
      className={[BASE, className].filter(Boolean).join(" ")}
      {...props}
    />
  );
});
