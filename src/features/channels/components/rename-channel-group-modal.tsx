import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Edit2, Layers, Users } from "lucide-react";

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

import { useUpdateChannelGroup } from "../api/use-update-channel-group";
import { Id } from "../../../../convex/_generated/dataModel";

interface RenameChannelGroupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group: {
    _id: Id<"channelGroups">;
    name: string;
    type: "group" | "user";
  } | null;
}

export const RenameChannelGroupModal = ({
  open,
  onOpenChange,
  group,
}: RenameChannelGroupModalProps) => {
  const { mutate, isPending } = useUpdateChannelGroup();

  const [name, setName] = useState("");

  useEffect(() => {
    if (group) {
      setName(group.name);
    }
  }, [group]);

  const handleClose = () => {
    setName("");
    onOpenChange(false);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!group) return;

    mutate(
      {
        groupId: group._id,
        name: name !== group.name ? name : undefined,
      },
      {
        onSuccess: () => {
          toast.success("Folder renamed successfully!");
          handleClose();
        },
        onError: (error) => {
          toast.error("Failed to rename folder");
          console.error(error);
        },
      }
    );
  };

  if (!group) return null;

  const Icon = group.type === "group" ? Layers : Users;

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
                Rename {group.type === "group" ? "group" : "person"} folder
              </DialogTitle>
              <DialogDescription>
                Give “{group.name}” a clearer name.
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
              placeholder="Folder name"
              className="h-11"
            />
          </div>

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
                "Renaming"
              ) : (
                <span className="flex items-center gap-2">
                  <Edit2 className="h-4 w-4" />
                  Rename folder
                </span>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
