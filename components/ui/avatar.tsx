import { HTMLAttributes } from "react";

export type AvatarVariant = "member" | "ai";

export interface AvatarProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  initials: string;
  /** ai swaps to a success-tinted fill with no border, matching the AI
   *  message-bubble identity (DESIGN.md Components). */
  variant?: AvatarVariant;
  size?: number;
}

const BASE = "inline-flex items-center justify-center rounded-full text-data";

export function Avatar({
  initials,
  variant = "member",
  size = 32,
  className,
  style,
  ...props
}: AvatarProps) {
  const isAi = variant === "ai";

  return (
    <span
      className={[BASE, isAi ? "" : "border border-line bg-surface-2", className]
        .filter(Boolean)
        .join(" ")}
      style={{
        width: size,
        height: size,
        backgroundColor: isAi
          ? "color-mix(in srgb, var(--color-success) 24%, transparent)"
          : undefined,
        ...style,
      }}
      {...props}
    >
      {initials}
    </span>
  );
}
