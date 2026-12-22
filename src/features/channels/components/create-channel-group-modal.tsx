"use client";

import { useEffect, useState } from "react";
import { FolderLock, FolderOpen } from "lucide-react";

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
import { cn } from "@/lib/utils";
import { Id } from "../../../../convex/_generated/dataModel";
import { useCreateChannelGroup } from "../api/use-create-channel-group";

interface CreateChannelGroupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: Id<"workspaces">;
}

const kinds = [
  {
    type: "group",
    icon: FolderOpen,
    title: "Open",
    body: "Everyone in the workspace",
  },
  {
    type: "user",
    icon: FolderLock,
    title: "Private",
    body: "Needs a password to open",
  },
] as const;

export function CreateChannelGroupModal({
  open,
  onOpenChange,
  workspaceId,
}: CreateChannelGroupModalProps) {
  const { mutate, isPending } = useCreateChannelGroup();
  const [type, setType] = useState<"group" | "user">("group");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setType("group");
    setName("");
    setPassword("");
    setError(null);
  }, [open]);

  const isPrivate = type === "user";
  const canSubmit =
    !isPending && name.trim() !== "" && (!isPrivate || password !== "");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    setError(null);
    mutate(
      {
        workspaceId,
        name: name.trim(),
        type,
        password: isPrivate ? password : undefined,
        isExpanded: true,
      },
      {
        onSuccess: () => onOpenChange(false),
        onError: (e) =>
          setError(errorMessage(e, "The folder was not created. Try again.")),
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogTitle>New folder</DialogTitle>
          <DialogDescription>
            Folders keep related channels together in the sidebar.
          </DialogDescription>

          <div className="mt-5 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="folder-name">Folder name</Label>
              <Input
                id="folder-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Client work"
                maxLength={50}
                autoComplete="off"
                autoFocus
              />
            </div>

            <fieldset>
              <legend className="text-sm font-medium">Who can open it</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {kinds.map((kind) => (
                  <label
                    key={kind.type}
                    className={cn(
                      "cursor-pointer rounded-lg p-3 ring-1 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand",
                      type === kind.type
                        ? "bg-brand-soft text-brand-deep ring-brand"
                        : "ring-line hover:bg-wash"
                    )}
                  >
                    <input
                      type="radio"
                      name="folder-type"
                      className="sr-only"
                      checked={type === kind.type}
                      onChange={() => setType(kind.type)}
                    />
                    <span className="flex items-center gap-2 text-sm font-bold">
                      <kind.icon className="h-4 w-4" />
                      {kind.title}
                    </span>
                    <span
                      className={cn(
                        "mt-1 block text-meta",
                        type !== kind.type && "text-fog"
                      )}
                    >
                      {kind.body}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {isPrivate && (
              <div className="space-y-2">
                <Label htmlFor="folder-password">Password</Label>
                <Input
                  id="folder-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
                <p className="text-meta text-fog">
                  Share it yourself. It can&apos;t be recovered.
                </p>
              </div>
            )}
            {error && <p className="text-meta text-danger-deep">{error}</p>}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              Create folder
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
