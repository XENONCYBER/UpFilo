import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

import { useDeleteChannel } from "../api/use-delete-channel";
import { Id } from "../../../../convex/_generated/dataModel";

interface DeleteChannelModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channel: {
    _id: Id<"channels">;
    name: string;
  } | null;
}

export const DeleteChannelModal = ({
  open,
  onOpenChange,
  channel,
}: DeleteChannelModalProps) => {
  const { mutate, isPending } = useDeleteChannel();

  const handleClose = () => {
    onOpenChange(false);
  };

  const handleDelete = () => {
    if (!channel) return;

    mutate(
      { id: channel._id },
      {
        onSuccess: () => {
          toast.success("Channel deleted successfully!");
          handleClose();
        },
        onError: (error) => {
          toast.error("Failed to delete channel");
          console.error(error);
        },
      }
    );
  };

  if (!channel) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete channel</DialogTitle>
          <DialogDescription>
            Delete “{channel.name}”? Every message in it goes too. This cannot
            be undone.
          </DialogDescription>
        </DialogHeader>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={isPending}
          >
            {isPending ? "Deleting" : "Delete channel"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
