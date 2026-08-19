"use client";

import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  danger,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-primary/40 p-4" role="dialog" aria-modal>
      <div className="w-full max-w-md rounded-lg border border-outline-variant bg-surface-container-lowest p-6 shadow-card">
        <div className="mb-4 flex items-start justify-between">
          <h3 className="font-headline-md text-headline-md text-on-surface">{title}</h3>
          <button onClick={onClose} className="text-on-surface-variant" aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <p className="mb-6 font-body-md text-body-md text-on-surface-variant">{description}</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
