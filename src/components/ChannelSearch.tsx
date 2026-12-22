"use client";

import { useDeferredValue, useState } from "react";
import { Search } from "lucide-react";

import { excerptAround, Highlight } from "./highlight";
import { SidePanel } from "./side-panel";
import { UserAvatar } from "./user-avatar";
import { Input } from "@/components/ui/input";
import { useSearchMessages } from "@/features/messages/api/use-search-messages";
import { formatRelativeDate } from "@/lib/format";
import { Id } from "../../convex/_generated/dataModel";

interface ChannelSearchProps {
  channelId: Id<"channels">;
  onClose: () => void;
  onMessageSelect: (messageId: string) => void;
}

export function ChannelSearch({
  channelId,
  onClose,
  onMessageSelect,
}: ChannelSearchProps) {
  const [query, setQuery] = useState("");
  const searchQuery = useDeferredValue(query.trim());
  const { data: messages, isLoading } = useSearchMessages({
    channelId,
    searchQuery,
    limit: 50,
  });

  return (
    <SidePanel title="Search this channel" onClose={onClose}>
      <div className="relative px-4 pb-3">
        <Search className="pointer-events-none absolute left-7 top-3 h-4 w-4 text-fog sm:top-3" />
        <Input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Word or person"
          aria-label="Search this channel"
          className="pl-9"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {!searchQuery ? (
          <p className="px-2 text-meta text-fog">
            Finds messages by what they say or who sent them.
          </p>
        ) : isLoading ? (
          <div className="space-y-4 px-2 pt-1">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-2">
                <div className="skeleton h-3.5 w-24" />
                <div className="skeleton h-3.5 w-full" />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <p className="px-2 text-meta text-fog">
            Nothing here matches “{searchQuery}”. Try fewer letters.
          </p>
        ) : (
          <ul>
            {[...messages].reverse().map((message: any) => (
              <li key={message._id}>
                <button
                  type="button"
                  onClick={() => onMessageSelect(message._id)}
                  className="w-full rounded-lg p-2 text-left hover:bg-wash"
                >
                  <span className="flex items-center gap-2">
                    <UserAvatar name={message.userName} size="xs" />
                    <span className="truncate text-meta font-bold">
                      <Highlight text={message.userName} query={searchQuery} />
                    </span>
                    <span className="ml-auto shrink-0 text-xs text-fog">
                      {formatRelativeDate(message.createdAt)}
                    </span>
                  </span>
                  <span className="mt-1 line-clamp-3 text-meta [overflow-wrap:anywhere]">
                    <Highlight
                      text={excerptAround(message.content, searchQuery)}
                      query={searchQuery}
                    />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SidePanel>
  );
}
