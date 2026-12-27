"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Accessible modal built on the native <dialog> element (focus trapping, Esc and inert background for free).
 * On small screens it renders as a bottom sheet.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  dark,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl" | "full";
  dark?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      document.documentElement.style.overflow = "hidden";
    }
    if (!open && el.open) el.close();
  }, [open]);

  useEffect(
    () => () => {
      document.documentElement.style.overflow = "";
    },
    [],
  );

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    const handleClose = () => {
      document.documentElement.style.overflow = "";
    };
    el.addEventListener("cancel", handleCancel);
    el.addEventListener("close", handleClose);
    return () => {
      el.removeEventListener("cancel", handleCancel);
      el.removeEventListener("close", handleClose);
    };
  }, [onClose]);

  const widths = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-4xl", full: "sm:max-w-6xl" };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        "m-0 mt-auto w-full max-w-none overflow-hidden p-0 open:flex open:flex-col",
        "max-h-[92dvh] rounded-t-[24px] sm:m-auto sm:max-h-[88dvh] sm:rounded-[24px]",
        "open:[animation:sheet-up_280ms_var(--bloom-ease)] sm:open:[animation:dialog-in_220ms_var(--bloom-ease)]",
        dark ? "bg-cal-panel text-cal-text" : "bg-surface text-ink",
        "shadow-pop",
        widths[size],
        className,
      )}
    >
      {open ? (
        <>
          <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-3 sm:px-6">
            <div className="min-w-0">
              <h2 id={titleId} className="text-lg font-bold tracking-tight">
                {title}
              </h2>
              {description ? <div className={cn("mt-0.5 text-sm", dark ? "text-cal-muted" : "text-muted")}>{description}</div> : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={cn("-mr-1 rounded-full p-2 transition-colors", dark ? "hover:bg-white/10" : "hover:bg-black/5")}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6">{children}</div>
          {footer ? (
            <div
              className={cn(
                "flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3.5 pb-[max(14px,env(safe-area-inset-bottom))] sm:px-6",
                dark ? "border-white/10" : "border-line",
              )}
            >
              {footer}
            </div>
          ) : null}
        </>
      ) : null}
    </dialog>
  );
}
