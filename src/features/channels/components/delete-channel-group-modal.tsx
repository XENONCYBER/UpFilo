import { toast } from "sonner";
import { AlertTriangle, Trash2 } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

import { useDeleteChannelGroup } from "../api/use-delete-channel-group";
import { Id } from "../../../../convex/_generated/dataModel";

interface DeleteChannelGroupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group: {
    _id: Id<"channelGroups">;
    name: string;
    type: "group" | "user";
  } | null;
}

export const DeleteChannelGroupModal = ({
  open,
  onOpenChange,
  group,
}: DeleteChannelGroupModalProps) => {
  const { mutate, isPending } = useDeleteChannelGroup();

  const handleClose = () => {
    onOpenChange(false);
  };

  const handleDelete = () => {
    if (!group) return;

    mutate(
      { groupId: group._id },
      {
        onSuccess: () => {
          toast.success("Folder deleted successfully!");
          handleClose();
        },
        onError: (error) => {
          toast.error("Failed to delete folder");
          console.error(error);
        },
      }
    );
  };

  if (!group) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <div className="flex-1">
              <DialogTitle>Delete folder</DialogTitle>
              <DialogDescription>This cannot be undone.</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="mt-4 rounded-[10px] border border-line bg-wash p-4">
          <p className="text-sm leading-relaxed">
            Delete the “{group.name}” folder? Channels inside it move back to
            the top level.
          </p>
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
          <Button
            type="button"
            onClick={handleDelete}
            disabled={isPending}
            variant="destructive"
          >
            {isPending ? (
              "Deleting"
            ) : (
              <span className="flex items-center gap-2">
                <Trash2 className="h-4 w-4" />
                Delete folder
              </span>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
