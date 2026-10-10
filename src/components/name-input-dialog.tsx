"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LogoIcon } from "./logo";

interface NameInputDialogProps {
  isOpen: boolean;
  onClose?: () => void;
  onNameSubmit: (name: string) => void;
  title?: string;
  description?: string;
  placeholder?: string;
  buttonText?: string;
  workspaceName?: string;
  defaultValue?: string;
}

export function NameInputDialog({
  isOpen,
  onClose,
  onNameSubmit,
  title = "Choose a display name",
  description,
  placeholder = "Your name",
  buttonText,
  workspaceName,
  defaultValue = "",
}: NameInputDialogProps) {
  const [name, setName] = useState(defaultValue);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) setName(defaultValue);
  }, [isOpen, defaultValue]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsLoading(true);
    try {
      await onNameSubmit(name.trim());
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className="mx-auto max-w-[400px] p-6"
        dismissible={false}
      >
        <div className="flex items-center gap-3">
          <LogoIcon size={30} />
          <div>
            <DialogTitle>
              {workspaceName ? `Join ${workspaceName}` : title}
            </DialogTitle>
            <DialogDescription>
              {description ||
                (workspaceName
                  ? "Pick the name your team will see next to your messages."
                  : "Pick the name your team will see next to your messages.")}
            </DialogDescription>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name-input">Display name</Label>
            <Input
              id="name-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Mara"
              className="h-11"
              disabled={isLoading}
            />
            <p className="text-[13px] text-fog">
              You can change this later by leaving the workspace.
            </p>
          </div>

          <DialogFooter className="mt-6">
            <Button
              type="submit"
              disabled={isLoading || !name.trim()}
              className="h-11 w-full"
            >
              {isLoading ? "Joining" : buttonText || "Continue"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
