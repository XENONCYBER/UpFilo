"use client";

import { useEffect } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";
import { X, Pin, Hash, User } from "lucide-react";
import { useGetActiveUsersWithPresence } from "@/features/workspaces/api/use-get-active-users-with-presence";
import { getUserColor, getUserInitials } from "@/lib/user-colors";

interface ChannelDetailsProps {
  channelId: Id<"channels">;
  workspaceId: Id<"workspaces">;
  onClose: () => void;
  onJumpToMessage: (messageId: string) => void;
}

export function ChannelDetails({
  channelId,
  workspaceId,
  onClose,
  onJumpToMessage,
}: ChannelDetailsProps) {
  const channel = useQuery(api.channels.getById, { id: channelId });
  const pinned = useQuery(api.messages.getPinnedMessages, { channelId });
  const { data: activeUsers } = useGetActiveUsersWithPresence({
    workspaceId,
    timeWindow: 5 * 60 * 1000,
  });

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div className="fixed inset-x-0 bottom-0 top-14 z-40 flex flex-col border-l border-line bg-paper shadow-pop md:absolute md:inset-y-0 md:left-auto md:right-0 md:w-80 md:max-w-[85%]">
      <div className="sticky top-0 z-10 flex min-h-12 shrink-0 items-center justify-between border-b border-line bg-paper px-4 py-3">
        <h3 className="font-display text-base font-semibold tracking-tight">
          Channel details
        </h3>
        <button
          onClick={onClose}
          aria-label="Close channel details"
          className="rounded-lg p-1.5 text-fog hover:bg-wash hover:text-ink"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar">
        {/* About */}
        <div>
          <p className="text-[13px] font-medium text-fog">About</p>
          {channel === undefined ? (
            <div className="mt-2 h-4 w-32 animate-pulse rounded bg-wash" />
          ) : channel === null ? (
            <p className="mt-1 text-sm text-fog">Channel not found.</p>
          ) : (
            <div className="mt-1">
              <p className="flex items-center gap-1.5 text-[15px] font-semibold text-ink">
                {channel.type === "user" ? (
                  <User className="h-4 w-4 text-fog" />
                ) : (
                  <Hash className="h-4 w-4 text-fog" />
                )}
                {channel.name}
              </p>
              {channel.description && (
                <p className="mt-1 text-sm leading-relaxed text-fog">
                  {channel.description}
                </p>
              )}
              <p className="mt-1 text-[13px] text-fog">
                Created{" "}
                {new Date(channel.createdAt).toLocaleDateString([], {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
            </div>
          )}
        </div>

        {/* Pinned messages */}
        <div className="mt-6">
          <p className="text-[13px] font-medium text-fog">
            Pinned {(pinned?.length ?? 0) > 0 && `(${pinned!.length})`}
          </p>
          {pinned === undefined ? (
            <div className="mt-2 space-y-2">
              <div className="h-12 animate-pulse rounded-lg bg-wash" />
            </div>
          ) : pinned.length === 0 ? (
            <p className="mt-1 text-sm text-fog">
              Nothing pinned yet. Pin important messages from the message menu.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {pinned.map((message: any) => (
                <li key={message._id}>
                  <button
                    onClick={() => onJumpToMessage(message._id)}
                    className="flex w-full items-start gap-2.5 rounded-lg border border-line p-2.5 text-left hover:border-brand-deep/40 hover:bg-wash"
                  >
                    <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-deep" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">
                        {message.userName}
                      </span>
                      <span className="block truncate text-[13px] text-fog">
                        {message.content}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Members in workspace */}
        <div className="mt-6">
          <p className="text-[13px] font-medium text-fog">
            Here now {(activeUsers?.length ?? 0) > 0 && `(${activeUsers!.length})`}
          </p>
          {!activeUsers || activeUsers.length === 0 ? (
            <p className="mt-1 text-sm text-fog">Nobody else is here right now.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {activeUsers.map((user: any) => (
                <li
                  key={user.userName}
                  className="flex items-center gap-2.5 rounded-lg px-1 py-1.5"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white"
                    style={{
                      backgroundColor: getUserColor(user.userName),
                    }}
                  >
                    {getUserInitials(user.userName)}
                  </span>
                  <span className="truncate text-sm text-ink">
                    {user.userName}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
