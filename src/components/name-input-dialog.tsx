"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/format";

interface NameInputDialogProps {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Keep the dialog open by throwing. The message is shown under the field. */
  onSubmit: (value: string) => void | Promise<void>;
  title: string;
  description?: string;
  label: string;
  submitLabel: string;
  placeholder?: string;
  defaultValue?: string;
  type?: "text" | "password";
  maxLength?: number;
  /** False for a gate the person has to pass. */
  dismissible?: boolean;
}

/** One question, one field, one button. */
export function NameInputDialog({
  open,
  onOpenChange,
  onSubmit,
  title,
  description,
  label,
  submitLabel,
  placeholder,
  defaultValue = "",
  type = "text",
  maxLength = 50,
  dismissible = true,
}: NameInputDialogProps) {
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValue(defaultValue);
    setError(null);
  }, [open, defaultValue]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    // Dialogs are portalled, but React still bubbles submit to parent forms.
    event.stopPropagation();
    const next = type === "password" ? value : value.trim();
    if (!next || isPending) return;
    setIsPending(true);
    setError(null);
    try {
      await onSubmit(next);
    } catch (e) {
      setError(errorMessage(e, "That did not work. Try again."));
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange?.(next)}>
      <DialogContent
        dismissible={dismissible}
        {...(description ? {} : { "aria-describedby": undefined })}
      >
        <form onSubmit={handleSubmit}>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
          <div className="mt-5 space-y-2">
            <Label htmlFor="name-input">{label}</Label>
            <Input
              id="name-input"
              type={type}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
              placeholder={placeholder}
              maxLength={maxLength}
              autoComplete="off"
              autoFocus
              aria-invalid={error !== null}
              aria-describedby={error ? "name-input-error" : undefined}
            />
            {error && (
              <p id="name-input-error" className="text-meta text-danger-deep">
                {error}
              </p>
            )}
          </div>
          <DialogFooter>
            {dismissible && (
              <Button
                variant="outline"
                onClick={() => onOpenChange?.(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              disabled={isPending || !value.trim()}
              className={dismissible ? undefined : "w-full"}
            >
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
