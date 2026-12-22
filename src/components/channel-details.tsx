"use client";

import { useQuery } from "convex/react";

import { SidePanel } from "./side-panel";
import { UserAvatar } from "./user-avatar";
import { useGetActiveUsersWithPresence } from "@/features/workspaces/api/use-get-active-users-with-presence";
import type { Channel } from "@/lib/channels";
import { formatRelativeDate } from "@/lib/format";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

interface ChannelDetailsProps {
  channel: Channel;
  workspaceId: Id<"workspaces">;
  onClose: () => void;
  onJumpToMessage: (messageId: string) => void;
}

export function ChannelDetails({
  channel,
  workspaceId,
  onClose,
  onJumpToMessage,
}: ChannelDetailsProps) {
  const pinned = useQuery(api.messages.getPinnedMessages, {
    channelId: channel._id,
  });
  const { data: activeUsers } = useGetActiveUsersWithPresence({
    workspaceId,
    timeWindow: 5 * 60 * 1000,
  });

  return (
    <SidePanel title="Channel details" onClose={onClose}>
      <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-4 pb-6">
        {channel.description && (
          <p className="text-sm leading-relaxed text-fog">
            {channel.description}
          </p>
        )}

        <section>
          <h3 className="text-meta font-semibold text-fog">Pinned</h3>
          {pinned === undefined ? (
            <div className="skeleton mt-2 h-12" />
          ) : pinned.length === 0 ? (
            <p className="mt-1.5 text-sm text-fog">
              Nothing pinned. Pin a message from its menu and it stays here.
            </p>
          ) : (
            <ul className="-mx-2 mt-1">
              {pinned.map((message) => (
                <li key={message._id}>
                  <button
                    type="button"
                    onClick={() => onJumpToMessage(message._id)}
                    className="w-full rounded-lg p-2 text-left hover:bg-wash"
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-meta font-bold">
                        {message.userName}
                      </span>
                      <span className="shrink-0 text-xs text-fog">
                        {formatRelativeDate(message.createdAt)}
                      </span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-sm [overflow-wrap:anywhere]">
                      {message.content}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3 className="text-meta font-semibold text-fog">
            Here now{activeUsers?.length ? ` (${activeUsers.length})` : ""}
          </h3>
          <ul className="mt-2 space-y-2.5">
            {(activeUsers ?? []).map((user: any) => (
              <li key={user.userName} className="flex items-center gap-2.5">
                <UserAvatar
                  name={user.userName}
                  size="sm"
                  status={user.status}
                />
                <span className="truncate text-sm font-medium">
                  {user.userName}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </SidePanel>
  );
}
