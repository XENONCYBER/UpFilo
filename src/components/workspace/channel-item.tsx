"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  Hash,
  Volume2,
  Lock,
  Users,
  User,
  MoreHorizontal,
  Edit,
  Trash,
  ArrowRight,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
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
import { useDeleteChannel } from "@/features/channels/api/use-delete-channel";
import { useUpdateChannel } from "@/features/channels/api/use-update-channel";
import { NameInputDialog } from "@/components/name-input-dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Id } from "../../../convex/_generated/dataModel";

interface Channel {
  id: string;
  name: string;
  type: "text" | "voice" | "announcement" | "private" | "user";
  isActive?: boolean;
  description?: string;
}

interface ChannelItemProps {
  channel: Channel;
  onClick?: (channel: Channel) => void;
  className?: string;
  showMenu?: boolean;
}

const channelIcons = {
  text: Hash,
  voice: Volume2,
  announcement: Users,
  private: Lock,
  user: User,
};

const channelStyles = {
  text: "text-neomorphic-text-secondary group-hover:text-brand-deep",
  voice: "text-brand-deep group-hover:text-brand-deep",
  announcement: "text-brand-deep group-hover:text-brand-deep",
  private: "text-brand-deep group-hover:text-brand-deep",
  user: "text-electric-purple group-hover:text-electric-purple",
};

export function ChannelItem({
  channel,
  onClick,
  className,
  showMenu = true,
}: ChannelItemProps) {
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isFinalConfirmOpen, setIsFinalConfirmOpen] = useState(false);
  const [deleteConfirmationName, setDeleteConfirmationName] = useState("");
  const { mutate: deleteChannel, isPending: isDeleting } = useDeleteChannel();
  const { mutate: updateChannel } = useUpdateChannel();

  const Icon = channel.type === "user" ? User : channelIcons[channel.type];
  const iconStyle =
    channel.type === "user" ? channelStyles.user : channelStyles[channel.type];

  const handleRename = (newName: string) => {
    updateChannel({
      id: channel.id as Id<"channels">,
      name: newName.trim(),
    });
    setIsRenameModalOpen(false);
  };

  const handleDelete = () => {
    deleteChannel(
      { id: channel.id as Id<"channels"> },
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

  const handleMenuClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  const handleChannelClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.(channel);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    // Prevent the touch event from triggering additional click events
    e.stopPropagation();
  };

  const channelButton = (
    <div
      className={cn(
        "w-full text-left px-2.5 py-1.5 transition-colors group relative rounded-md flex items-center gap-2.5 min-h-[32px]",
        channel.isActive
          ? "bg-brand-soft text-brand-deep font-medium border-l-2 border-brand-deep"
          : "text-neomorphic-text-secondary hover:text-neomorphic-text hover:bg-neomorphic-surface/50",
        className
      )}
    >
      <button
        onClick={handleChannelClick}
        onTouchEnd={handleTouchEnd}
        className="flex items-center gap-2.5 flex-1 min-w-0 focus:outline-none"
      >
        <Icon
          className={cn(
            "h-3.5 w-3.5 flex-shrink-0 transition-colors",
            channel.isActive ? "text-brand-deep" : iconStyle
          )}
        />

        <span
          className={cn(
            "text-sm transition-colors flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap",
            channel.isActive && "font-medium"
          )}
        >
          {channel.name}
        </span>
      </button>

      {/* 3-dot menu */}
      {showMenu && (
        <div
          className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-all duration-200 flex-shrink-0 z-10"
          onClick={handleMenuClick}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-1.5 rounded-lg hover:bg-neomorphic-surface/80 transition-all duration-200 text-neomorphic-text-secondary hover:text-neomorphic-text hover:scale-110 focus:outline-none focus:opacity-100">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="card-glass border border-neomorphic-border/50 shadow-2xl min-w-[160px] z-50 backdrop-blur-xl"
              sideOffset={8}
            >
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  setIsRenameModalOpen(true);
                }}
                className="flex items-center gap-3 px-3 py-2.5 text-sm text-neomorphic-text hover:bg-neomorphic-surface/60 focus:bg-neomorphic-surface/60 cursor-pointer rounded-lg transition-colors"
              >
                <Edit className="h-4 w-4 text-brand-deep" />
                <span className="font-medium">Rename</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-neomorphic-border/30" />
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  confirmDelete();
                }}
                className="flex items-center gap-3 px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10 focus:bg-destructive/10 cursor-pointer rounded-lg transition-colors"
              >
                <Trash className="h-4 w-4" />
                <span className="font-medium">Delete</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );

  return (
    <>
      {channelButton}

      {/* Rename Modal */}
      <NameInputDialog
        isOpen={isRenameModalOpen}
        onNameSubmit={handleRename}
        onClose={() => setIsRenameModalOpen(false)}
        title="Rename channel"
        placeholder="Enter new channel name"
        defaultValue={channel.name}
        buttonText="Rename Channel"
        description="Enter a new name for this channel"
      />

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
              Delete channel
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div>
                <p>
                  Delete{" "}
                  <span className="font-semibold text-ink">
                    "{channel.name}"
                  </span>
                  ? This cannot be undone.
                </p>
                <p className="mt-2 font-medium text-destructive">
                  This permanently removes:
                </p>
                <ul className="mt-2 ml-4 list-disc text-sm space-y-1">
                  <li>All messages in this channel</li>
                  <li>All uploaded files and media</li>
                </ul>

                {/* Confirmation Input */}
                <div className="mt-6 space-y-2">
                  <label className="text-sm font-medium text-ink">
                    Type{" "}
                    <span className="font-semibold text-destructive">
                      "{channel.name}"
                    </span>{" "}
                    to confirm
                  </label>
                  <Input
                    value={deleteConfirmationName}
                    onChange={(e) => setDeleteConfirmationName(e.target.value)}
                    placeholder="Channel name"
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
              disabled={deleteConfirmationName !== channel.name}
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

      {/* Delete Channel Final Confirmation Dialog - Step 2 */}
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
              the channel{" "}
              <span className="font-semibold text-ink">
                "{channel.name}"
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
              onClick={handleDelete}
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
    </>
  );
}
