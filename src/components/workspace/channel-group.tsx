"use client";

import { useState } from "react";
import {
  ChevronRight,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { ChannelIcon } from "@/components/channel-view";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { NameInputDialog } from "@/components/name-input-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCreateChannel } from "@/features/channels/api/use-create-channels";
import { useDeleteChannel } from "@/features/channels/api/use-delete-channel";
import { useDeleteChannelGroup } from "@/features/channels/api/use-delete-channel-group";
import { useUpdateChannel } from "@/features/channels/api/use-update-channel";
import { useUpdateChannelGroup } from "@/features/channels/api/use-update-channel-group";
import { useVerifyUserGroupPassword } from "@/features/channels/api/use-verify-user-group-password";
import {
  Channel,
  ChannelFolder,
  isFolderLocked,
  unlockFolder,
} from "@/lib/channels";
import { cn } from "@/lib/utils";
import { Id } from "../../../convex/_generated/dataModel";

const rowActions =
  "flex shrink-0 items-center opacity-0 focus-within:opacity-100 group-hover/row:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:none)]:opacity-100";

function RowMenu({
  label,
  onRename,
  onDelete,
}: {
  label: string;
  onRename: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="icon-btn !h-9 !w-8 hover:bg-ink/[0.07] sm:!h-7 sm:!w-7"
        aria-label={`Options for ${label}`}
      >
        <MoreHorizontal className="h-4 w-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onRename}>
          <Pencil /> Rename
        </DropdownMenuItem>
        <DropdownMenuItem destructive onSelect={onDelete}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ChannelRow({
  channel,
  isActive,
  onSelect,
}: {
  channel: Channel;
  isActive: boolean;
  onSelect: () => void;
}) {
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const { mutate: updateChannel } = useUpdateChannel();
  const { mutate: deleteChannel, isPending } = useDeleteChannel();

  return (
    <li
      className={cn(
        "group/row flex items-center rounded-md pr-0.5 transition-colors duration-150",
        isActive
          ? "bg-brand text-brand-ink [&_.icon-btn:hover]:bg-white/20 [&_.icon-btn]:text-brand-ink"
          : "text-fog hover:bg-ink/[0.06] hover:text-ink"
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-current={isActive ? "page" : undefined}
        className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left text-sm sm:min-h-8"
      >
        <ChannelIcon channel={channel} className="h-4 w-4 shrink-0 opacity-75" />
        <span className={cn("truncate", isActive ? "font-semibold" : "font-medium")}>
          {channel.name}
        </span>
      </button>
      <span className={rowActions}>
        <RowMenu
          label={channel.name}
          onRename={() => setDialog("rename")}
          onDelete={() => setDialog("delete")}
        />
      </span>

      <NameInputDialog
        open={dialog === "rename"}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Rename channel"
        label="Channel name"
        submitLabel="Rename"
        defaultValue={channel.name}
        onSubmit={async (name) => {
          await updateChannel({ id: channel._id, name }, { throwError: true });
          setDialog(null);
        }}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={(open) => !open && setDialog(null)}
        title={`Delete ${channel.name}?`}
        description="Every message and file in this channel will be removed for everyone. This can't be undone."
        typeToConfirm={channel.name}
        confirmLabel="Delete channel"
        isPending={isPending}
        onConfirm={() =>
          deleteChannel(
            { id: channel._id },
            {
              onSuccess: () => {
                setDialog(null);
                toast.success(`Deleted ${channel.name}`);
              },
              onError: () =>
                toast.error("The channel was not deleted. Try again."),
            }
          )
        }
      />
    </li>
  );
}

interface ChannelGroupProps {
  folder: ChannelFolder;
  workspaceId: Id<"workspaces">;
  selectedChannelId?: string;
  /** Opens every folder that still has matches while the list is filtered. */
  forceOpen?: boolean;
  onSelect: (channel: Channel) => void;
}

export function ChannelGroup({
  folder,
  workspaceId,
  selectedChannelId,
  forceOpen = false,
  onSelect,
}: ChannelGroupProps) {
  const isPrivate = folder.type === "user";
  const [isExpanded, setIsExpanded] = useState(!isPrivate);
  const [dialog, setDialog] = useState<"add" | "rename" | "delete" | null>(
    null
  );
  // Set while the password is asked: what to do once it is right.
  const [afterUnlock, setAfterUnlock] = useState<(() => void) | null>(null);

  const { mutate: createChannel } = useCreateChannel();
  const { mutate: updateGroup } = useUpdateChannelGroup();
  const { mutate: deleteGroup, isPending } = useDeleteChannelGroup();
  const verifyPassword = useVerifyUserGroupPassword();

  const withAccess = (action: () => void) => {
    if (isFolderLocked(folder)) setAfterUnlock(() => action);
    else action();
  };

  const isOpen = isExpanded || forceOpen;
  const count = folder.channels.length;

  return (
    <div>
      <div className="group/row flex items-center rounded-md pr-0.5 text-fog hover:text-ink">
        <button
          type="button"
          onClick={() =>
            isOpen
              ? setIsExpanded(false)
              : withAccess(() => setIsExpanded(true))
          }
          aria-expanded={isOpen}
          className="flex min-h-10 min-w-0 flex-1 items-center gap-1.5 rounded-md px-2 text-left text-meta font-semibold sm:min-h-8"
        >
          <ChevronRight
            className={cn(
              "h-3.5 w-3.5 shrink-0 transition-transform duration-150",
              isOpen && "rotate-90"
            )}
          />
          <span className="truncate">{folder.name}</span>
          {isPrivate && <Lock className="h-3 w-3 shrink-0" />}
        </button>
        <span className={rowActions}>
          <button
            type="button"
            onClick={() => withAccess(() => setDialog("add"))}
            className="icon-btn !h-9 !w-8 hover:bg-ink/[0.07] sm:!h-7 sm:!w-7"
            aria-label={`Add a channel to ${folder.name}`}
            title="Add a channel"
          >
            <Plus className="h-4 w-4" />
          </button>
          <RowMenu
            label={folder.name}
            onRename={() => withAccess(() => setDialog("rename"))}
            onDelete={() => withAccess(() => setDialog("delete"))}
          />
        </span>
      </div>

      {isOpen && (
        <ul className="mb-1 space-y-px">
          {folder.channels.map((channel) => (
            <ChannelRow
              key={channel._id}
              channel={channel}
              isActive={channel._id === selectedChannelId}
              onSelect={() => withAccess(() => onSelect(channel))}
            />
          ))}
          {count === 0 && (
            <li>
              <button
                type="button"
                onClick={() => withAccess(() => setDialog("add"))}
                className="flex min-h-10 w-full items-center gap-2 rounded-md px-2 text-left text-sm text-fog hover:bg-ink/[0.06] hover:text-ink sm:min-h-8"
              >
                <Plus className="h-4 w-4" /> Add the first channel
              </button>
            </li>
          )}
        </ul>
      )}

      <NameInputDialog
        open={afterUnlock !== null}
        onOpenChange={(open) => !open && setAfterUnlock(null)}
        title={`Open ${folder.name}`}
        description="This folder is private. Ask whoever made it for the password."
        label="Password"
        type="password"
        maxLength={200}
        submitLabel="Open folder"
        onSubmit={async (password) => {
          let correct = false;
          try {
            correct = await verifyPassword(folder._id, password);
          } catch {
            throw new Error("Could not check the password. Try again.");
          }
          if (!correct) throw new Error("That password is not right.");
          unlockFolder(folder._id);
          setIsExpanded(true);
          const next = afterUnlock;
          setAfterUnlock(null);
          next?.();
        }}
      />
      <NameInputDialog
        open={dialog === "add"}
        onOpenChange={(open) => !open && setDialog(null)}
        title={`New channel in ${folder.name}`}
        label="Channel name"
        placeholder="e.g. design-reviews"
        submitLabel="Create channel"
        onSubmit={async (name) => {
          const id = await createChannel(
            {
              name,
              workspaceId,
              groupId: folder._id,
              type: folder.type,
              subType: "text",
            },
            { throwError: true }
          );
          setDialog(null);
          setIsExpanded(true);
          if (id) {
            onSelect({
              _id: id as Id<"channels">,
              name,
              type: folder.type,
              subType: "text",
            });
          }
        }}
      />
      <NameInputDialog
        open={dialog === "rename"}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Rename folder"
        label="Folder name"
        submitLabel="Rename"
        defaultValue={folder.name}
        onSubmit={async (name) => {
          await updateGroup(
            { groupId: folder._id, name },
            { throwError: true }
          );
          setDialog(null);
        }}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={(open) => !open && setDialog(null)}
        title={`Delete ${folder.name}?`}
        description={
          count > 0
            ? `This also deletes the ${count === 1 ? "channel" : `${count} channels`} inside, with every message and file. This can't be undone.`
            : "The folder is empty. This can't be undone."
        }
        typeToConfirm={folder.name}
        confirmLabel="Delete folder"
        isPending={isPending}
        onConfirm={() =>
          deleteGroup(
            { groupId: folder._id },
            {
              onSuccess: () => {
                setDialog(null);
                toast.success(`Deleted ${folder.name}`);
              },
              onError: () =>
                toast.error("The folder was not deleted. Try again."),
            }
          )
        }
      />
    </div>
  );
}
