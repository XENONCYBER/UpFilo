"use client";

import { useState, useEffect } from "react";
import { Search, X, Clock, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSearchMessages } from "@/features/messages/api/use-search-messages";
import { Id } from "../../convex/_generated/dataModel";
import { getUserColor, getUserInitials } from "@/lib/user-colors";

interface ChannelSearchProps {
  channelId: Id<"channels"> | null;
  isOpen: boolean;
  onClose: () => void;
  onMessageSelect?: (messageId: string) => void;
  className?: string;
}

export function ChannelSearch({
  channelId,
  isOpen,
  onClose,
  onMessageSelect,
  className,
}: ChannelSearchProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const { data: messages, isLoading } = useSearchMessages({
    channelId,
    searchQuery,
    limit: 50,
  });

  useEffect(() => {
    if (!isOpen) setSearchQuery("");
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) onClose();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInDays = (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);

    if (diffInDays < 1) {
      return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    } else if (diffInDays < 7) {
      return `${Math.floor(diffInDays)}d ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const highlightText = (text: string, query: string) => {
    if (!query.trim()) return text;
    const regex = new RegExp(
      `(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
      "gi"
    );
    const parts = text.split(regex);
    return parts.map((part, index) =>
      regex.test(part) ? (
        <mark key={index} className="rounded bg-brand-soft px-0.5 font-medium text-ink">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  const stripHtml = (html: string) => {
    if (typeof window === "undefined") return html;
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || "";
  };

  if (!isOpen) return null;

  return (
    <div
      className={cn(
        "absolute left-2 right-2 top-full z-30 mt-1 max-h-[calc(100dvh-8rem)] overflow-hidden rounded-[12px] border border-line bg-paper shadow-pop sm:left-4 sm:right-4",
        className
      )}
    >
      <div className="border-b border-line p-3">
        <div className="flex items-center gap-2.5 rounded-[10px] border border-line bg-wash px-3 py-2.5 focus-within:border-brand">
          <Search className="h-4 w-4 shrink-0 text-fog" />
          <input
            placeholder="Search messages in this channel"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
            className="flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-fog"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="rounded-md p-1 text-fog hover:bg-paper hover:text-ink"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={onClose}
            className="rounded-md p-1 text-fog hover:bg-paper hover:text-ink"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="overflow-hidden">
        <ScrollArea className="max-h-[calc(100dvh-12rem)] sm:max-h-[400px]">
          <div className="p-2">
            {!searchQuery.trim() ? (
              <div className="flex flex-col items-center py-10 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-wash">
                  <Search className="h-5 w-5 text-fog" />
                </div>
                <p className="mt-3 text-sm font-medium">Search this channel</p>
                <p className="mt-0.5 text-[13px] text-fog">
                  Type above to find messages
                </p>
              </div>
            ) : isLoading ? (
              <div className="space-y-1 py-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="flex items-start gap-3 p-3">
                    <div className="h-8 w-8 animate-pulse rounded-lg bg-wash" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-24 animate-pulse rounded bg-wash" />
                      <div className="h-3.5 w-3/4 animate-pulse rounded bg-wash" />
                    </div>
                  </div>
                ))}
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center py-10 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-wash">
                  <MessageSquare className="h-5 w-5 text-fog" />
                </div>
                <p className="mt-3 text-sm font-medium">No messages found</p>
                <p className="mt-0.5 text-[13px] text-fog">
                  Try different keywords
                </p>
              </div>
            ) : (
              <div>
                <p className="px-2 py-2 text-[13px] text-fog">
                  {messages.length} result{messages.length !== 1 ? "s" : ""}.
                  Select one to jump to it.
                </p>
                {messages.map((message: any) => (
                  <button
                    key={message._id}
                    onClick={() => onMessageSelect?.(message._id)}
                    className="w-full rounded-lg p-2.5 text-left hover:bg-wash"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-xs font-semibold text-white"
                        style={{
                          backgroundColor: getUserColor(message.userName),
                        }}
                      >
                        {getUserInitials(message.userName)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {message.userName}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-fog">
                            <Clock className="h-3 w-3" />
                            {formatDate(message.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-fog">
                          {highlightText(
                            stripHtml(message.content).substring(0, 150) +
                              (stripHtml(message.content).length > 150
                                ? "..."
                                : ""),
                            searchQuery
                          )}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </ScrollArea>
      </div>

      {searchQuery.trim() && messages.length > 0 && (
        <div className="border-t border-line bg-wash px-4 py-2.5">
          <p className="text-center text-xs text-fog">
            Press Esc to close
          </p>
        </div>
      )}
    </div>
  );
}
