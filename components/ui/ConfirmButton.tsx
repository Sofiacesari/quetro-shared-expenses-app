"use client";

import { useRef, type ReactNode } from "react";
import { Button } from "./Button";

/**
 * A button that asks first (DESIGN_SYSTEM "Confirm dialog"). The confirm button submits the
 * surrounding form, so the action runs only after "Yes".
 */
export function ConfirmButton({
  children,
  title,
  body,
  confirmLabel,
  variant = "secondary",
  danger = true,
  disabled,
  full,
}: {
  children: ReactNode;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  danger?: boolean;
  disabled?: boolean;
  full?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button
        type="button"
        variant={variant}
        full={full}
        disabled={disabled}
        onClick={() => dialog.current?.showModal()}
      >
        {children}
      </Button>
      <dialog
        ref={dialog}
        className="bg-surface rounded-card shadow-float backdrop:bg-ink/40 m-auto w-[min(92vw,24rem)] p-6 text-left"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      >
        <h2 className="text-title-sm font-semibold">{title}</h2>
        <div className="text-body text-ink-2 mt-2">{body}</div>
        <div className="mt-6 flex flex-col gap-2.5">
          <Button
            type="submit"
            variant={danger ? "danger" : "primary"}
            full
            onClick={() => dialog.current?.close()}
          >
            {confirmLabel}
          </Button>
          <Button type="button" variant="secondary" full onClick={() => dialog.current?.close()}>
            Cancel
          </Button>
        </div>
      </dialog>
    </>
  );
}
