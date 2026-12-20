import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap select-none " +
  "transition-[transform,background-color,opacity] duration-150 ease-quetro active:scale-[0.98] " +
  "disabled:pointer-events-none disabled:opacity-45";

const variants: Record<Variant, string> = {
  primary: "bg-action text-white hover:bg-action-hover",
  secondary: "border border-line-strong text-ink hover:bg-sunken",
  ghost: "text-owe hover:bg-sunken px-2",
  danger: "bg-danger text-white hover:bg-ember-800",
};

const sizes: Record<Size, string> = {
  md: "h-11 px-5 text-body",
  lg: "h-13 px-6 text-body-lg",
};

type Common = { variant?: Variant; size?: Size; icon?: ReactNode; full?: boolean; className?: string };

export function buttonClasses({ variant = "primary", size = "md", full, className }: Common) {
  return cn(
    base,
    variants[variant],
    variant !== "ghost" && sizes[size],
    variant === "ghost" && "h-9 text-body",
    full && "w-full",
    className,
  );
}

/** Pill button. Pass `href` to render a link that looks like a button. */
export function Button({
  variant,
  size,
  icon,
  full,
  className,
  children,
  ...props
}: Common & ComponentProps<"button">) {
  return (
    <button className={buttonClasses({ variant, size, full, className })} {...props}>
      {icon}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  icon,
  full,
  className,
  children,
  ...props
}: Common & ComponentProps<typeof Link>) {
  return (
    <Link className={buttonClasses({ variant, size, full, className })} {...props}>
      {icon}
      {children}
    </Link>
  );
}
