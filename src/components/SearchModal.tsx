"use client";

import { useDeferredValue, useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";

import { FileGlyph } from "./files/file-glyph";
import type { ViewableFile } from "./files/file-viewer";
import { excerptAround, Highlight } from "./highlight";
import { UserAvatar } from "./user-avatar";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  useSearchWorkspaceFiles,
  useSearchWorkspaceMessages,
} from "@/features/messages/api/use-search-messages";
import { channelIdList } from "@/lib/channels";
import { formatRelativeDate } from "@/lib/format";
import { formatFileSize } from "@/lib/upload";
import { cn } from "@/lib/utils";
import { Id } from "../../convex/_generated/dataModel";

interface SearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: Id<"workspaces">;
  hiddenChannelIds: Set<string>;
  onMessageSelect: (messageId: string, channelId: string) => void;
  onFileSelect: (file: ViewableFile) => void;
}

export function SearchModal({
  open,
  onOpenChange,
  workspaceId,
  hiddenChannelIds,
  onMessageSelect,
  onFileSelect,
}: SearchModalProps) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"messages" | "files">("messages");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchQuery = useDeferredValue(query.trim());

  const excludeChannelIds = channelIdList(hiddenChannelIds);
  const messageSearch = useSearchWorkspaceMessages({
    workspaceId,
    searchQuery,
    limit: 50,
    excludeChannelIds,
  });
  const fileSearch = useSearchWorkspaceFiles({
    workspaceId,
    searchQuery,
    fileType: "all",
    limit: 50,
    excludeChannelIds,
  });

  const isVisible = (item: { channelId: string }) =>
    !hiddenChannelIds.has(item.channelId);
  const messages = messageSearch.data.filter(isVisible);
  const files = fileSearch.data.filter(isVisible);
  const isLoading =
    tab === "messages" ? messageSearch.isLoading : fileSearch.isLoading;
  const isEmpty = (tab === "messages" ? messages : files).length === 0;

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  // Arrow keys walk from the field through the results and back.
  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const rows = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>("[data-result]") ?? []
    );
    if (rows.length === 0) return;
    event.preventDefault();
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const next = event.key === "ArrowDown" ? at + 1 : at - 1;
    if (next < 0) inputRef.current?.focus();
    else rows[Math.min(next, rows.length - 1)].focus();
  };

  const tabs = [
    { id: "messages", label: "Messages", count: messages.length },
    { id: "files", label: "Files", count: files.length },
  ] as const;

  const rowClass =
    "flex w-full items-start gap-3 rounded-lg p-2.5 text-left outline-none hover:bg-wash focus-visible:bg-wash focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        onKeyDown={handleKeyDown}
        className="top-[max(1rem,10dvh)] flex h-[min(34rem,80dvh)] max-w-xl translate-y-0 flex-col overflow-hidden !p-0"
      >
        <DialogTitle className="sr-only">Search this workspace</DialogTitle>
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line pl-4 pr-14">
          <Search className="h-4 w-4 shrink-0 text-fog" />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search messages and files"
            aria-label="Search messages and files"
            className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-fog"
          />
        </div>

        <div role="tablist" className="flex shrink-0 gap-1 px-2.5 pt-2.5">
          {tabs.map(({ id, label, count }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                "h-9 rounded-md px-3 text-sm font-semibold sm:h-8",
                tab === id
                  ? "bg-brand-soft text-brand-deep"
                  : "text-fog hover:bg-wash hover:text-ink"
              )}
            >
              {label}
              {searchQuery && (
                <span className="ml-1.5 font-medium">{count}</span>
              )}
            </button>
          ))}
        </div>

        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto p-2">
          {!searchQuery ? (
            <p className="px-2.5 py-3 text-sm text-fog">
              Look for a word, a person or a file name across every channel.
            </p>
          ) : isLoading ? (
            <div className="space-y-5 p-2.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex gap-3">
                  <div className="skeleton h-8 w-8" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-3.5 w-32" />
                    <div className="skeleton h-3.5 w-3/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : isEmpty ? (
            <p className="px-2.5 py-3 text-sm text-fog">
              No {tab} match “{searchQuery}”.
              {tab === "messages" && files.length > 0 && (
                <>
                  {" "}
                  <button
                    type="button"
                    onClick={() => setTab("files")}
                    className="font-semibold text-brand-deep hover:underline"
                  >
                    See {files.length} matching{" "}
                    {files.length === 1 ? "file" : "files"}
                  </button>
                </>
              )}
            </p>
          ) : tab === "messages" ? (
            messages.map((message: any) => (
              <button
                key={message._id}
                type="button"
                data-result
                onClick={() => onMessageSelect(message._id, message.channelId)}
                className={rowClass}
              >
                <UserAvatar name={message.userName} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2 text-meta">
                    <span className="truncate font-bold">
                      <Highlight text={message.userName} query={searchQuery} />
                    </span>
                    <span className="truncate text-fog">
                      {message.channelName}
                    </span>
                    <span className="ml-auto shrink-0 text-xs text-fog">
                      {formatRelativeDate(message.createdAt)}
                    </span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 text-sm [overflow-wrap:anywhere]">
                    <Highlight
                      text={excerptAround(message.content, searchQuery)}
                      query={searchQuery}
                    />
                  </span>
                </span>
              </button>
            ))
          ) : (
            files.map((file: any) => (
              <button
                key={file.id}
                type="button"
                data-result
                onClick={() => onFileSelect(file)}
                className={cn(rowClass, "items-center")}
              >
                <FileGlyph name={file.name} type={file.type} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    <Highlight text={file.name} query={searchQuery} />
                  </span>
                  <span className="block truncate text-meta text-fog">
                    {formatFileSize(file.size || 0)}, {file.uploadedBy} in{" "}
                    {file.channelName}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-fog">
                  {formatRelativeDate(file.uploadedAt)}
                </span>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
