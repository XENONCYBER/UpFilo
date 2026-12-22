"use client";

import { useQuery } from "convex/react";
import { AtSign, CornerUpLeft } from "lucide-react";

import { PanelHeader } from "./panel-header";
import { UserAvatar } from "./user-avatar";
import { channelIdList } from "@/lib/channels";
import { formatRelativeDate } from "@/lib/format";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

interface MentionsViewProps {
  workspaceId: Id<"workspaces">;
  userName: string;
  hiddenChannelIds: Set<string>;
  onOpenMessage: (messageId: string, channelId: string) => void;
}

export function MentionsView({
  workspaceId,
  userName,
  hiddenChannelIds,
  onOpenMessage,
}: MentionsViewProps) {
  const result = useQuery(api.messages.getMentions, {
    workspaceId,
    userName,
    limit: 50,
    excludeChannelIds: channelIdList(hiddenChannelIds),
  });
  const items = result?.filter((m) => !hiddenChannelIds.has(m.channelId));

  return (
    <div className="flex h-full flex-col">
      <PanelHeader title="Mentions and replies" />
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-3 sm:px-4">
        {items === undefined ? (
          <div className="max-w-3xl space-y-6 p-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-3">
                <div className="skeleton h-9 w-9" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-3.5 w-40" />
                  <div className="skeleton h-3.5 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="max-w-[48ch] px-3 py-4 text-body text-fog">
            Nothing yet. When someone writes{" "}
            <span className="rounded bg-brand-soft px-1 py-px font-semibold text-brand-deep">
              @{userName}
            </span>{" "}
            or replies to you, it shows up here.
          </p>
        ) : (
          <ul className="max-w-3xl">
            {items.map((message) => (
              <li key={message._id}>
                <button
                  type="button"
                  onClick={() => onOpenMessage(message._id, message.channelId)}
                  className="flex w-full gap-3 rounded-lg p-3 text-left hover:bg-wash"
                >
                  <UserAvatar name={message.userName} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-1.5 text-meta text-fog">
                      <span className="truncate text-sm font-bold text-ink">
                        {message.userName}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1">
                        {message.reason === "reply" ? (
                          <CornerUpLeft className="h-3 w-3 self-center" />
                        ) : (
                          <AtSign className="h-3 w-3 self-center" />
                        )}
                        {message.reason === "reply"
                          ? "replied in"
                          : "mentioned you in"}
                      </span>
                      <span className="truncate">{message.channelName}</span>
                      <span className="ml-auto shrink-0 text-xs">
                        {formatRelativeDate(message.createdAt)}
                      </span>
                    </span>
                    <span className="mt-0.5 line-clamp-3 text-body [overflow-wrap:anywhere]">
                      {message.content}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
