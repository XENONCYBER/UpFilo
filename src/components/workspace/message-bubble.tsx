"use client";

import dynamic from "next/dynamic";
import { memo, useState } from "react";
import { useMutation } from "convex/react";
import {
  Copy,
  CornerUpLeft,
  MessageSquareReply,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import type { EditorValue } from "./editor";
import { MessageContent } from "./message-content";
import { useReply } from "../ReplyProvider";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { MessageAttachments } from "@/components/files/message-attachments";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/user-avatar";
import { useDeleteMessage } from "@/features/messages/api/use-delete-message";
import { useEditMessage } from "@/features/messages/api/use-edit-message";
import { cleanupStoredFiles } from "@/features/shared/api/cleanup-files";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";

const Editor = dynamic(() => import("./editor"), { ssr: false });

export interface ChatMessage {
  _id: Id<"messages">;
  channelId: Id<"channels">;
  content: string;
  userName: string;
  createdAt: number;
  updatedAt?: number;
  isEdited?: boolean;
  isPinned?: boolean;
  richContent?: {
    delta?: { ops?: any[] };
    mentions?: string[];
    attachments?: { name: string; url: string; type?: string; size?: number }[];
  };
  replyToId?: Id<"messages">;
  replyToContent?: string;
  replyToUserName?: string;
  replyToDeleted?: boolean;
}

interface MessageBubbleProps {
  message: ChatMessage;
  currentUser?: string;
  /** Follows another message by the same person, so the name is not repeated. */
  isGrouped?: boolean;
  isHighlighted?: boolean;
  replyCount?: number;
  onJump: (messageId: string) => void;
  onShowReplies: (messageId: Id<"messages">) => void;
}

export const MessageBubble = memo(function MessageBubble({
  message,
  currentUser,
  isGrouped = false,
  isHighlighted = false,
  replyCount = 0,
  onJump,
  onShowReplies,
}: MessageBubbleProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { setReplyingTo } = useReply();
  const { mutate: editMessage, isPending: isSaving } = useEditMessage();
  const { mutate: deleteMessage, isPending: isDeleting } = useDeleteMessage();
  const pinMessage = useMutation(api.messages.pinMessage);
  const unpinMessage = useMutation(api.messages.unpinMessage);

  const isMine = message.userName === currentUser;
  const attachments = message.richContent?.attachments ?? [];
  // Messages with only files carry generated text ("Shared 2 files").
  const isFilesOnly = attachments.length > 0 && !message.richContent?.delta;

  const reply = () =>
    setReplyingTo({
      _id: message._id,
      content: message.content,
      userName: message.userName,
    });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      toast.success("Copied");
    } catch {
      toast.error("Copying is blocked by your browser.");
    }
  };

  const togglePin = async () => {
    try {
      await (message.isPinned ? unpinMessage : pinMessage)({
        messageId: message._id,
      });
      toast.success(message.isPinned ? "Unpinned" : "Pinned to this channel");
    } catch {
      toast.error("The pin did not change. Try again.");
    }
  };

  const saveEdit = async ({ delta, text, mentions }: EditorValue) => {
    if (isSaving) return;
    if (!text && attachments.length === 0) {
      toast.error("A message can't be empty. Delete it instead.");
      return;
    }
    const richContent: Record<string, unknown> = { ...message.richContent };
    if (text) {
      richContent.delta = delta;
      richContent.mentions = mentions;
    } else {
      delete richContent.delta;
      delete richContent.mentions;
    }
    try {
      await editMessage({
        messageId: message._id,
        content:
          text ||
          `Shared ${attachments.length} file${attachments.length === 1 ? "" : "s"}`,
        userName: currentUser ?? "",
        richContent,
      });
      setIsEditing(false);
    } catch {
      toast.error("Your edit was not saved. Try again.");
    }
  };

  const remove = async () => {
    try {
      const result = (await deleteMessage({
        messageId: message._id,
        userName: currentUser ?? "",
      })) as { fileUrls?: string[] } | undefined;
      setConfirmDelete(false);
      // The message is gone either way. Storage cleanup runs behind it.
      if (result?.fileUrls?.length) void cleanupStoredFiles(result.fileUrls);
    } catch {
      toast.error("The message was not deleted. Try again.");
    }
  };

  const fullDate = new Date(message.createdAt).toLocaleString();

  return (
    <div
      id={`message-${message._id}`}
      className={cn(
        "group relative flex gap-3 rounded-lg px-2 transition-colors duration-500 hover:bg-wash hover:duration-0 has-[[data-state=open]]:bg-wash sm:px-3",
        isGrouped ? "py-1" : "mt-3 py-1",
        isHighlighted && "bg-brand-soft hover:bg-brand-soft"
      )}
    >
      <div className="w-9 shrink-0">
        {isGrouped ? (
          <time
            title={fullDate}
            className="block whitespace-nowrap pt-1 text-right text-[0.625rem] leading-4 text-fog opacity-0 group-hover:opacity-100"
          >
            {formatTime(message.createdAt).replace(/\s?[AP]M$/i, "")}
          </time>
        ) : (
          <UserAvatar name={message.userName} className="mt-0.5" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        {!isGrouped && (
          <div className="flex min-w-0 items-baseline gap-2 pr-10">
            <span className="truncate text-[0.9375rem] font-bold">
              {message.userName}
            </span>
            <time
              title={fullDate}
              className="shrink-0 text-xs text-fog"
            >
              {formatTime(message.createdAt)}
            </time>
            {message.isPinned && (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brand-deep">
                <Pin className="h-3 w-3" />
                Pinned
              </span>
            )}
          </div>
        )}

        {message.replyToId && message.replyToUserName && (
          <button
            type="button"
            disabled={message.replyToDeleted}
            onClick={() => onJump(message.replyToId!)}
            className="mb-0.5 flex max-w-full items-center gap-1.5 rounded text-meta text-fog enabled:hover:text-ink"
          >
            <CornerUpLeft className="h-3.5 w-3.5 shrink-0" />
            <span className="shrink-0 font-semibold">
              {message.replyToUserName}
            </span>
            <span className="truncate">
              {message.replyToDeleted
                ? "Original message deleted"
                : message.replyToContent}
            </span>
          </button>
        )}

        {isEditing ? (
          <div className="my-1">
            <Editor
              variant="update"
              placeholder="Edit your message"
              defaultValue={
                isFilesOnly
                  ? undefined
                  : ((message.richContent?.delta?.ops
                      ? message.richContent.delta
                      : { ops: [{ insert: message.content }] }) as {
                      ops: unknown[];
                    })
              }
              hasFiles={attachments.length > 0}
              locked={isSaving}
              onSubmit={saveEdit}
              onCancel={() => setIsEditing(false)}
            />
          </div>
        ) : (
          !isFilesOnly && (
            <MessageContent
              content={message.content}
              delta={message.richContent?.delta}
              mentions={message.richContent?.mentions}
              me={currentUser}
            />
          )
        )}

        {attachments.length > 0 && <MessageAttachments files={attachments} />}

        {(message.isEdited || (isGrouped && message.isPinned)) &&
          !isEditing && (
            <p className="flex items-center gap-1.5 text-xs text-fog">
              {isGrouped && message.isPinned && (
                <span className="inline-flex items-center gap-1 font-medium text-brand-deep">
                  <Pin className="h-3 w-3" />
                  Pinned
                </span>
              )}
              {message.isEdited && (
                <span
                  title={
                    message.updatedAt
                      ? new Date(message.updatedAt).toLocaleString()
                      : undefined
                  }
                >
                  Edited
                </span>
              )}
            </p>
          )}

        {replyCount > 0 && (
          <button
            type="button"
            onClick={() => onShowReplies(message._id)}
            className="mt-1 inline-flex items-center gap-1.5 rounded text-meta font-semibold text-brand-deep hover:underline"
          >
            <MessageSquareReply className="h-3.5 w-3.5" />
            {replyCount} {replyCount === 1 ? "reply" : "replies"}
          </button>
        )}
      </div>

      {!isEditing && (
        <div className="absolute right-1.5 top-0 flex rounded-md opacity-0 focus-within:opacity-100 group-hover:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:hover)]:-top-3 [@media(hover:hover)]:bg-raised [@media(hover:hover)]:ring-1 [@media(hover:hover)]:ring-line [@media(hover:none)]:opacity-60">
          <button
            type="button"
            onClick={reply}
            className="icon-btn [@media(hover:none)]:hidden"
            title="Reply"
            aria-label="Reply"
          >
            <CornerUpLeft className="h-4 w-4" />
          </button>
          {isMine && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="icon-btn [@media(hover:none)]:hidden"
              title="Edit"
              aria-label="Edit"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              className="icon-btn"
              title="More"
              aria-label="More actions"
            >
              <MoreHorizontal className="h-4 w-4" />
            </DropdownMenuTrigger>
            {/* Reply and Edit move focus into an editor; let them keep it. */}
            <DropdownMenuContent
              align="end"
              onCloseAutoFocus={(event) => event.preventDefault()}
            >
              <DropdownMenuItem onSelect={reply}>
                <CornerUpLeft /> Reply
              </DropdownMenuItem>
              {!isFilesOnly && (
                <DropdownMenuItem onSelect={copy}>
                  <Copy /> Copy text
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={togglePin}>
                {message.isPinned ? <PinOff /> : <Pin />}
                {message.isPinned ? "Unpin" : "Pin to channel"}
              </DropdownMenuItem>
              {isMine && (
                <>
                  <DropdownMenuItem onSelect={() => setIsEditing(true)}>
                    <Pencil /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    destructive
                    onSelect={() => setConfirmDelete(true)}
                  >
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this message?"
        description={
          attachments.length > 0
            ? `The message and its ${attachments.length === 1 ? "file" : `${attachments.length} files`} will be removed for everyone. This can't be undone.`
            : "It will be removed for everyone. This can't be undone."
        }
        confirmLabel="Delete message"
        onConfirm={remove}
        isPending={isDeleting}
      />
    </div>
  );
});
