import { useState } from "react";
import { toast } from "sonner";
import { Layers, Folder, Users } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useCreateChannelGroup } from "../api/use-create-channel-group";
import { useConvexWorkspaceId } from "@/hooks/use-convex-workspace-id";

interface CreateChannelGroupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: "group" | "user";
  workspaceId?: any;
}

export const CreateChannelGroupModal = ({
  open,
  onOpenChange,
  type,
  workspaceId: propWorkspaceId,
}: CreateChannelGroupModalProps) => {
  const hookWorkspaceId = useConvexWorkspaceId();
  const workspaceId = propWorkspaceId || hookWorkspaceId;
  const { mutate, isPending } = useCreateChannelGroup();

  const [name, setName] = useState("");
  const [password, setPass] = useState("");

  const handleClose = () => {
    setName("");
    setPass("");
    onOpenChange(false);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!name.trim()) {
      return;
    }

    if (!workspaceId) {
      toast.error("Workspace not found");
      return;
    }

    mutate(
      {
        workspaceId: workspaceId as any,
        name,
        type,
        password: password.trim(),
        isExpanded: true,
      },
      {
        onSuccess: () => {
          toast.success(
            `${type === "group" ? "Group" : "User"} folder created successfully!`
          );
          handleClose();
        },
        onError: (error) => {
          toast.error("Failed to create folder");
          console.error(error);
        },
      }
    );
  };

  const Icon = type === "group" ? Layers : Users;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-brand-soft">
              <Icon className="h-5 w-5 text-ink" />
            </div>
            <div className="flex-1">
              <DialogTitle>
                Create {type === "group" ? "group" : "person"} folder
              </DialogTitle>
              <DialogDescription>
                {type === "group"
                  ? "Group related channels together."
                  : "Keep personal channels behind a password."}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Folder name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isPending}
              required
              minLength={1}
              maxLength={50}
              placeholder={`e.g. ${type === "group" ? "projects" : "teammates"}`}
              className="h-11"
            />
          </div>

          {type === "user" && (
            <div className="space-y-1.5">
              <Label htmlFor="user-folder-password">Folder password</Label>
              <Input
                id="user-folder-password"
                type="password"
                value={password}
                onChange={(e) => setPass(e.target.value)}
                disabled={isPending}
                required
                minLength={1}
                placeholder="Required to open this folder"
                className="h-11"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={handleClose}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                "Creating"
              ) : (
                <span className="flex items-center gap-2">
                  <Folder className="h-4 w-4" />
                  Create folder
                </span>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
