import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useCreateChannel } from "../api/use-create-channels";
import { useConvexWorkspaceId } from "@/hooks/use-convex-workspace-id";
import { Id } from "../../../../convex/_generated/dataModel";
import { toast } from "sonner";

interface CreateChannelModalProps {
  children: React.ReactNode;
  workspaceId?: any; // Convex workspace ID, optional for backwards compatibility
  groupId?: Id<"channelGroups">;
  channelType: "group" | "user";
  onSuccess?: () => void;
}

export const CreateChannelModal = ({
  children,
  workspaceId: propWorkspaceId,
  groupId,
  channelType,
  onSuccess,
}: CreateChannelModalProps) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [subType, setSubType] = useState<
    "text" | "voice" | "announcement" | "private"
  >("text");
  const [isPrivate, setIsPrivate] = useState(false); // For user channels toggle

  // Use prop workspaceId if provided, otherwise use hook for backwards compatibility
  const hookWorkspaceId = useConvexWorkspaceId();
  const workspaceId = propWorkspaceId || hookWorkspaceId;
  const { mutate, isPending } = useCreateChannel();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Channel name is required");
      return;
    }

    if (!workspaceId) {
      toast.error("Workspace not found");
      return;
    }

    mutate(
      {
        name: name.trim(),
        workspaceId: workspaceId as Id<"workspaces">,
        type: channelType,
        subType: channelType === "user" && isPrivate ? "private" : subType,
        groupId,
        description: description.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success(`Channel "${name}" created successfully`);
          setOpen(false);
          setName("");
          setDescription("");
          setSubType("text");
          setIsPrivate(false);
          onSuccess?.();
        },
        onError: (error) => {
          toast.error(error.message || "Failed to create channel");
        },
      }
    );
  };

  const subTypeOptions =
    channelType === "group"
      ? [
          {
            value: "text",
            label: "Text Channel",
            description: "Send messages, images, GIFs, opinions, and puns",
          },
          {
            value: "voice",
            label: "Voice Channel",
            description:
              "Hang out together with voice, video, and screen share",
          },
          {
            value: "announcement",
            label: "Announcement Channel",
            description: "Important updates for your team",
          },
        ]
      : [
          {
            value: "private",
            label: "Direct Message",
            description: "Private conversation with a team member",
          },
        ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            Create {channelType === "group" ? "channel" : "person channel"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium">Channel type</Label>
            {channelType === "group" ? (
              <RadioGroup
                value={subType}
                onValueChange={(value: string) => setSubType(value as any)}
                className="space-y-1"
              >
                {subTypeOptions.map((option) => (
                  <div
                    key={option.value}
                    className="flex items-start space-x-3 rounded-[10px] border border-line px-3 py-2.5"
                  >
                    <RadioGroupItem
                      value={option.value}
                      id={option.value}
                      className="mt-0.5"
                    />
                    <div className="space-y-0.5">
                      <Label
                        htmlFor={option.value}
                        className="cursor-pointer font-medium"
                      >
                        {option.label}
                      </Label>
                      <p className="text-[13px] text-fog">
                        {option.description}
                      </p>
                    </div>
                  </div>
                ))}
              </RadioGroup>
            ) : (
              <div className="rounded-[10px] border border-line bg-wash p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <Label className="font-medium">
                      Private channel
                    </Label>
                    <p className="max-w-xs text-[13px] text-fog">
                      Only the two of you can read it.
                    </p>
                  </div>
                  <Switch
                    checked={isPrivate}
                    onChange={(e) => setIsPrivate(e.target.checked)}
                    size="default"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="channel-name" className="text-sm font-medium">
              Channel name
            </Label>
            <Input
              id="channel-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                channelType === "group"
                  ? "e.g. general"
                  : "e.g. Mara"
              }
            />
            <p className="text-[13px] text-fog">
              {channelType === "group"
                ? "Lowercase, no spaces, under 21 characters."
                : "The name of the person you want to message."}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="channel-description"
              className="text-sm font-medium"
            >
              Description, optional
            </Label>
            <Textarea
              id="channel-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={`What is this ${channelType === "group" ? "channel" : "conversation"} for?`}
              className="min-h-[80px] resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || !name.trim()}>
              {isPending ? "Creating" : "Create channel"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
