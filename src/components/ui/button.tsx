import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "black";

const variants: Record<Variant, string> = {
  primary: "bg-secondary text-on-secondary hover:bg-secondary-container hover:text-on-secondary-container",
  secondary: "bg-surface-container-highest text-on-surface hover:bg-outline-variant",
  outline: "border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low",
  ghost: "text-on-surface-variant hover:bg-surface-container-high",
  danger: "border border-error text-error bg-surface-container-lowest hover:bg-error-container",
  black: "bg-primary text-on-primary hover:bg-primary-container",
};

export function Button({
  className,
  variant = "primary",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded px-4 py-2 font-label-md text-label-md transition-colors disabled:opacity-50 disabled:pointer-events-none",
        variants[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
