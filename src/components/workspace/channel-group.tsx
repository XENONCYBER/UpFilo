"use client";

import { useState } from "react";
import {
  ChevronDown,
  Plus,
  MoreHorizontal,
  Trash,
  Edit,
  ArrowRight,
} from "lucide-react";
import { ChannelItem } from "./channel-item";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useVerifyUserGroupPassword } from "@/features/channels/api/use-verify-user-group-password";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useCreateChannel } from "@/features/channels/api/use-create-channels";
import { useDeleteChannelGroup } from "@/features/channels/api/use-delete-channel-group";
import { useUpdateChannelGroup } from "@/features/channels/api/use-update-channel-group";
import { useConvexWorkspaceId } from "@/hooks/use-convex-workspace-id";
import { NameInputDialog } from "@/components/name-input-dialog";
import { Id } from "../../../convex/_generated/dataModel";

interface Channel {
  _id: Id<"channels">;
  name: string;
  type: "group" | "user";
  subType: "text" | "voice" | "announcement" | "private";
  isActive?: boolean;
  description?: string;
}

interface ChannelGroupProps {
  id: Id<"channelGroups">;
  name: string;
  channels: Channel[];
  type: "group" | "user";
  isExpanded?: boolean;
  onChannelSelect?: (channel: Channel) => void;
}

export const ChannelGroup = ({
  id,
  name,
  channels,
  type,
  onChannelSelect,
}: ChannelGroupProps) => {
  // User channel groups are collapsed by default, group channels are expanded
  const [isExpanded, setIsExpanded] = useState(type === "group");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isFinalConfirmOpen, setIsFinalConfirmOpen] = useState(false);
  const [deleteConfirmationName, setDeleteConfirmationName] = useState("");
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [pendingChannel, setPendingChannel] = useState<Channel | null>(null);
  const verifyPassword = useVerifyUserGroupPassword();
  const workspaceId = useConvexWorkspaceId();
  const { mutate: deleteGroup, isPending: isDeleting } =
    useDeleteChannelGroup();
  const { mutate: createChannel } = useCreateChannel();
  const { mutate: updateGroup } = useUpdateChannelGroup();

  const onAddChannel = (channelName: string) => {
    console.log("Creating channel:", {
      name: channelName,
      workspaceId: workspaceId,
      groupId: id,
      type: type,
      subType: "text",
    });

    if (!workspaceId) {
      console.error("No workspace ID found");
      return;
    }

    createChannel(
      {
        name: channelName,
        workspaceId: workspaceId as Id<"workspaces">,
        groupId: id,
        type: type, // Use the group's type (group or user)
        subType: "text", // Default to text subtype
      },
      {
        onSuccess: (data) => {
          console.log("Channel created successfully:", data);
          setIsModalOpen(false);
        },
        onError: (error) => {
          console.error("Failed to create channel:", error);
        },
      }
    );
  };

  const onRenameGroup = (newName: string) => {
    updateGroup({
      groupId: id,
      name: newName.trim(),
    });
    setIsRenameModalOpen(false);
  };

  const onDelete = () => {
    deleteGroup(
      { groupId: id },
      {
        onSuccess: () => {
          setIsFinalConfirmOpen(false);
          setIsDeleteConfirmOpen(false);
          setDeleteConfirmationName("");
        },
      }
    );
  };

  const confirmDelete = () => {
    setIsDeleteConfirmOpen(true);
  };

  const handleProceedToFinalConfirm = () => {
    setIsDeleteConfirmOpen(false);
    setIsFinalConfirmOpen(true);
  };

  const handleCancelFinalConfirm = () => {
    setIsFinalConfirmOpen(false);
    setIsDeleteConfirmOpen(true);
  };

  // Helper: session key for this group
  const sessionKey = `userGroupPassword:${id}`;

  // Check if device is mobile/touch
  const isMobileDevice = () => {
    if (typeof window === "undefined") return false;
    return (
      window.innerWidth < 768 ||
      "ontouchstart" in window ||
      navigator.maxTouchPoints > 0
    );
  };

  // Handler for mobile password entry using native prompt
  const handleMobilePasswordEntry = async (channel: Channel) => {
    const password = window.prompt(
      "This channel group is protected. Please enter the password:"
    );
    if (password === null) return; // User cancelled

    try {
      const isPasswordCorrect = await verifyPassword(id, password);
      if (isPasswordCorrect) {
        sessionStorage.setItem(sessionKey, "verified");
        onChannelSelect?.(channel);
      } else {
        alert("Incorrect password. Please try again.");
      }
    } catch (err: any) {
      alert("An error occurred. Please try again.");
    }
  };

  // Handler for channel click
  const handleChannelClick = async (channel: Channel) => {
    // Don't handle click if dialog is already open
    if (showPasswordDialog) return;

    if (type === "user") {
      // Check if password already verified in this session
      if (sessionStorage.getItem(sessionKey) === "verified") {
        onChannelSelect?.(channel);
        return;
      }

      // Use native prompt on mobile devices for better touch support
      if (isMobileDevice()) {
        handleMobilePasswordEntry(channel);
        return;
      }

      // Use custom dialog on desktop
      setPendingChannel(channel);
      setShowPasswordDialog(true);
    } else {
      onChannelSelect?.(channel);
    }
  };

  // Handler for password submit
  const handlePasswordSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pendingChannel) return;
    setPasswordError("");
    try {
      const isPasswordCorrect = await verifyPassword(id, passwordInput);
      if (isPasswordCorrect) {
        sessionStorage.setItem(sessionKey, "verified");
        setShowPasswordDialog(false);
        setPasswordInput("");
        setPasswordError("");
        onChannelSelect?.(pendingChannel);
        setPendingChannel(null);
      } else {
        setPasswordError("Incorrect password. Please try again.");
      }
    } catch (err: any) {
      setPasswordError("An error occurred. Please try again.");
    }
  };

  return (
    <div className="space-y-0.5 mb-1">
      <div className="group flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-neomorphic-surface/40 transition-colors min-h-[32px] cursor-pointer">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-x-2 text-[13px] font-medium text-fog flex-1 min-w-0 text-left hover:text-ink transition-colors duration-200"
        >
          <ChevronDown
            className={cn(
              "size-3 transition-transform duration-300 ease-in-out flex-shrink-0 text-neomorphic-text-secondary/70",
              !isExpanded && "-rotate-90"
            )}
          />
          <span className="select-none font-bold overflow-hidden text-ellipsis whitespace-nowrap opacity-90 group-hover:opacity-100 transition-opacity">
            {name}
          </span>
        </button>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-all duration-200 flex-shrink-0 transform translate-x-2 group-hover:translate-x-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsModalOpen(true);
            }}
            className="p-1.5 rounded-md hover:bg-neomorphic-surface/80 transition-all duration-200 text-neomorphic-text-secondary hover:text-brand-deep hover:scale-110 focus:outline-none focus:opacity-100"
            title="Create Channel"
          >
            <Plus className="size-3.5" />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                onClick={(e) => e.stopPropagation()}
                className="p-1.5 rounded-md hover:bg-neomorphic-surface/80 transition-all duration-200 text-neomorphic-text-secondary hover:text-neomorphic-text hover:scale-110 focus:outline-none focus:opacity-100"
              >
                <MoreHorizontal className="size-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="border border-neomorphic-border/50 shadow-2xl min-w-[160px] z-[9999] bg-neomorphic-bg backdrop-blur-xl rounded-lg p-1"
              sideOffset={8}
            >
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  setIsRenameModalOpen(true);
                }}
                className="flex items-center gap-3 px-3 py-2.5 text-sm text-neomorphic-text hover:bg-neomorphic-surface/60 focus:bg-neomorphic-surface/60 cursor-pointer rounded-lg transition-colors whitespace-nowrap"
              >
                <Edit className="h-4 w-4 flex-shrink-0 text-brand-deep" />
                <span className="font-medium">Rename Group</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  confirmDelete();
                }}
                className="flex items-center gap-3 px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10 focus:bg-destructive/10 cursor-pointer rounded-lg transition-colors whitespace-nowrap"
              >
                <Trash className="h-4 w-4 flex-shrink-0" />
                <span className="font-medium">Delete Group</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {isExpanded && (
        <div className="pl-4 space-y-0.5">
          {channels?.map((channel) => (
            <ChannelItem
              key={channel._id}
              channel={{
                id: channel._id,
                name: channel.name,
                type: channel.subType,
                isActive: channel.isActive,
                description: channel.description,
              }}
              onClick={() => handleChannelClick(channel)}
            />
          ))}
        </div>
      )}

      <NameInputDialog
        isOpen={isModalOpen}
        onNameSubmit={onAddChannel}
        onClose={() => setIsModalOpen(false)}
        title="Create a new channel"
        placeholder="Enter channel name"
        buttonText="Create Channel"
        description="Enter a name for your new channel"
      />

      <NameInputDialog
        isOpen={isRenameModalOpen}
        onNameSubmit={onRenameGroup}
        onClose={() => setIsRenameModalOpen(false)}
        title="Rename group"
        placeholder="Enter new group name"
        defaultValue={name}
        buttonText="Rename Group"
        description="Enter a new name for this channel group"
      />

      {/* Password Dialog for user-type groups */}
      <Dialog
        open={showPasswordDialog}
        onOpenChange={(open) => {
          // On mobile, NEVER allow automatic closing - only explicit button clicks
          const isMobile =
            typeof window !== "undefined" && window.innerWidth < 768;
          if (!open && isMobile) {
            // Block all automatic closes on mobile
            return;
          }
          if (!open) {
            // Reset state when closing (desktop only gets here)
            setPasswordInput("");
            setPasswordError("");
            setPendingChannel(null);
          }
          setShowPasswordDialog(open);
        }}
      >
        <DialogContent
          onClose={() => {
            setShowPasswordDialog(false);
            setPasswordInput("");
            setPasswordError("");
            setPendingChannel(null);
          }}
        >
          <form onSubmit={handlePasswordSubmit}>
            <DialogHeader>
              <DialogTitle>Enter Group Password</DialogTitle>
              <DialogDescription>
                This channel group is protected. Please enter the password to
                continue.
              </DialogDescription>
            </DialogHeader>
            <Input
              type="password"
              placeholder="Password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className="mt-4"
            />
            {passwordError && (
              <div className="text-destructive text-sm mt-2">{passwordError}</div>
            )}
            <DialogFooter className="mt-4">
              <Button type="submit" variant="default">
                Submit
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setShowPasswordDialog(false);
                  setPasswordInput("");
                  setPasswordError("");
                  setPendingChannel(null);
                }}
              >
                Cancel
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog - Step 1: Type Name */}
      <AlertDialog
        open={isDeleteConfirmOpen}
        onOpenChange={(open) => {
          setIsDeleteConfirmOpen(open);
          if (!open) {
            setDeleteConfirmationName("");
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-[10px] bg-destructive/10 flex items-center justify-center">
                <Trash className="w-5 h-5 text-destructive" />
              </div>
              Delete group
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div>
                <p>
                  Delete{" "}
                  <span className="font-semibold text-ink">
                    "{name}"
                  </span>
                  ? This cannot be undone.
                </p>
                {channels && channels.length > 0 && (
                  <p className="mt-2 text-fog">
                    The {channels.length} channel
                    {channels.length !== 1 ? "s" : ""} inside stay, ungrouped.
                  </p>
                )}
                <p className="mt-2 font-medium text-destructive">
                  This permanently removes the group and its settings.
                </p>

                {/* Confirmation Input */}
                <div className="mt-6 space-y-2">
                  <label className="text-sm font-medium text-ink">
                    Type{" "}
                    <span className="font-semibold text-destructive">
                      "{name}"
                    </span>{" "}
                    to confirm
                  </label>
                  <Input
                    value={deleteConfirmationName}
                    onChange={(e) => setDeleteConfirmationName(e.target.value)}
                    placeholder="Group name"
                    className="h-10"
                  />
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setDeleteConfirmationName("");
              }}
            >
              Keep it
            </AlertDialogCancel>
            <Button
              onClick={handleProceedToFinalConfirm}
              disabled={deleteConfirmationName !== name}
              variant="destructive"
            >
              <div className="flex items-center gap-2">
                <ArrowRight className="w-4 h-4" />
                Continue
              </div>
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Group Final Confirmation Dialog - Step 2 */}
      <AlertDialog
        open={isFinalConfirmOpen}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setIsFinalConfirmOpen(false);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-[10px] bg-destructive/10 flex items-center justify-center">
                <Trash className="w-5 h-5 text-destructive" />
              </div>
              Last check
            </AlertDialogTitle>
            <AlertDialogDescription>
              You are about to{" "}
              <span className="font-semibold text-destructive">
                permanently delete
              </span>{" "}
              the group{" "}
              <span className="font-semibold text-ink">
                "{name}"
              </span>
              .
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={isDeleting}
              onClick={handleCancelFinalConfirm}
            >
              Go back
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={onDelete}
              disabled={isDeleting}
              className="rounded-[10px] bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
            >
              {isDeleting ? (
                "Deleting"
              ) : (
                <div className="flex items-center gap-2">
                  <Trash className="w-4 h-4" />
                  Yes, delete it
                </div>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
