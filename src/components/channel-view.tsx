"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useConvex, useQuery } from "convex/react";
import {
  ArrowDown,
  Hash,
  Info,
  Lock,
  Megaphone,
  Paperclip,
  Search,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";

import { ChannelDetails } from "./channel-details";
import { ChannelSearch } from "./ChannelSearch";
import { PanelHeader } from "./panel-header";
import { ReplyProvider } from "./ReplyProvider";
import { useUserSession } from "./user-session-provider";
import {
  ChatInput,
  ComposerHandle,
  OutgoingMessage,
} from "./workspace/chat-input";
import { ChatMessage, MessageBubble } from "./workspace/message-bubble";
import { useGetMessages } from "@/features/messages/api/use-get-messages";
import { useSendMessage } from "@/features/messages/api/use-send-message";
import type { Channel } from "@/lib/channels";
import { formatDayLabel, isSameDay } from "@/lib/format";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

const PAGE_SIZE = 50;
const MAX_LOADED = 1000;
const GROUP_WINDOW_MS = 5 * 60 * 1000;
const NEAR_BOTTOM_PX = 120;

export function ChannelIcon({
  channel,
  className,
}: {
  channel: Pick<Channel, "type" | "subType">;
  className?: string;
}) {
  if (channel.type === "user" || channel.subType === "private") {
    return <Lock className={className} />;
  }
  if (channel.subType === "voice") return <Volume2 className={className} />;
  if (channel.subType === "announcement") {
    return <Megaphone className={className} />;
  }
  return <Hash className={className} />;
}

interface ChannelViewProps {
  channel: Channel;
  workspaceId: Id<"workspaces">;
  highlightedMessageId?: string | null;
  onHighlightClear?: () => void;
}

/** One open channel. The parent keys it by channel id, so state never leaks. */
export function ChannelView({
  channel,
  workspaceId,
  highlightedMessageId,
  onHighlightClear,
}: ChannelViewProps) {
  const [panel, setPanel] = useState<"search" | "details" | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [jumpTarget, setJumpTarget] = useState<string | null>(null);
  const [hasUnseen, setHasUnseen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<ComposerHandle>(null);
  const dragDepth = useRef(0);
  // True while the reader sits at the bottom. Only then does the list follow.
  const stickRef = useRef(true);
  const lastIdRef = useRef<string | null>(null);
  const anchorRef = useRef<{ height: number; top: number } | null>(null);

  const { userName } = useUserSession();
  const convex = useConvex();
  const { mutate: sendMessage } = useSendMessage({ channelId: channel._id });
  const { data, isLoading, isLoadingMore } = useGetMessages({
    channelId: channel._id,
    // One past the page. Otherwise a channel with exactly 50, 100, … messages
    // offers "Show older messages" when there is nothing older.
    limit: limit + 1,
  });
  const fetched = useMemo(() => (data ?? []) as ChatMessage[], [data]);
  const hasOlder = fetched.length > limit && limit < MAX_LOADED;
  const messages = useMemo(
    () => (fetched.length > limit ? fetched.slice(1) : fetched),
    [fetched, limit]
  );

  const messageIds = useMemo(() => messages.map((m) => m._id), [messages]);
  const replyCounts = useQuery(
    api.messages.getReplyCounts,
    messageIds.length > 0 ? { replyIds: messageIds } : "skip"
  );
  // Counts reload with every new message. Keep the old ones to avoid flicker.
  const [lastCounts, setLastCounts] = useState<Record<string, number>>({});
  if (replyCounts && replyCounts !== lastCounts) setLastCounts(replyCounts);

  const scrollToEnd = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = scrollRef.current;
    if (!el) return;
    stickRef.current = true;
    setHasUnseen(false);
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  // Follow new messages at the bottom; hold still when history is prepended.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const last = messages[messages.length - 1];
    if (!el || !last) return;

    if (anchorRef.current && !isLoadingMore) {
      const { height, top } = anchorRef.current;
      el.scrollTop = top + (el.scrollHeight - height);
      anchorRef.current = null;
    }
    if (last._id !== lastIdRef.current) {
      const isFirstLoad = lastIdRef.current === null;
      lastIdRef.current = last._id;
      if (isFirstLoad || stickRef.current || last.userName === userName) {
        scrollToEnd();
      } else {
        setHasUnseen(true);
      }
    }
  }, [messages, isLoadingMore, userName, scrollToEnd]);

  // Images finish loading after the messages do and push the list down.
  useEffect(() => {
    const el = scrollRef.current;
    const content = contentRef.current;
    if (!el || !content) return;
    const observer = new ResizeObserver(() => {
      if (stickRef.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(content);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    if (stickRef.current) setHasUnseen(false);
  };

  const loadOlder = () => {
    const el = scrollRef.current;
    if (!el || isLoadingMore) return;
    anchorRef.current = { height: el.scrollHeight, top: el.scrollTop };
    setLimit((current) => current + PAGE_SIZE);
  };

  const jumpTo = useCallback((messageId: string) => {
    stickRef.current = false;
    setPanel(null);
    setJumpTarget(messageId);
  }, []);

  useEffect(() => {
    if (highlightedMessageId) {
      jumpTo(highlightedMessageId);
      onHighlightClear?.();
    }
  }, [highlightedMessageId, jumpTo, onHighlightClear]);

  // Page back until the target is on screen, then show it.
  useEffect(() => {
    if (!jumpTarget || isLoading || isLoadingMore) return;
    if (messages.some((m) => m._id === jumpTarget)) {
      setJumpTarget(null);
      setHighlighted(jumpTarget);
      requestAnimationFrame(() =>
        document
          .getElementById(`message-${jumpTarget}`)
          ?.scrollIntoView({ block: "center" })
      );
      return;
    }
    if (hasOlder) {
      setLimit((current) => Math.min(current + PAGE_SIZE * 4, MAX_LOADED));
      return;
    }
    setJumpTarget(null);
    toast.error(
      messages.length >= MAX_LOADED
        ? "That message is too far back to open here."
        : "That message was deleted."
    );
  }, [jumpTarget, messages, isLoading, isLoadingMore, hasOlder]);

  useEffect(() => {
    if (!highlighted) return;
    const timer = setTimeout(() => setHighlighted(null), 2200);
    return () => clearTimeout(timer);
  }, [highlighted]);

  const showReplies = useCallback(
    async (messageId: Id<"messages">) => {
      try {
        const replies = await convex.query(api.messages.getReplies, {
          replyToId: messageId,
        });
        if (replies.length > 0) jumpTo(replies[0]._id);
      } catch {
        toast.error("The replies did not load. Try again.");
      }
    },
    [convex, jumpTo]
  );

  const handleSend = async (message: OutgoingMessage) => {
    if (!userName) throw new Error("No display name set");
    await sendMessage({ ...message, userName });
  };

  const dragHasFiles = (event: React.DragEvent) =>
    event.dataTransfer.types.includes("Files");

  const handleDrop = (event: React.DragEvent) => {
    if (!dragHasFiles(event)) return;
    event.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);
    const files: File[] = [];
    let folders = 0;
    for (const item of Array.from(event.dataTransfer.items)) {
      if (item.kind !== "file") continue;
      if (item.webkitGetAsEntry?.()?.isDirectory) folders++;
      else {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (folders > 0) {
      toast.error("Folders can't be uploaded. Zip the folder and drop that.");
    }
    if (files.length > 0) composerRef.current?.addFiles(files);
  };

  return (
    <ReplyProvider>
      <div
        className="relative flex h-full min-h-0 flex-col"
        onDragEnter={(event) => {
          if (!dragHasFiles(event)) return;
          event.preventDefault();
          dragDepth.current++;
          setIsDragging(true);
        }}
        onDragOver={(event) => dragHasFiles(event) && event.preventDefault()}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setIsDragging(false);
        }}
        onDropCapture={handleDrop}
      >
        <PanelHeader
          title={
            <>
              <ChannelIcon channel={channel} className="h-[1.125rem] w-[1.125rem] shrink-0 text-fog" />
              <span className="truncate">{channel.name}</span>
            </>
          }
          subtitle={channel.description}
        >
          <button
            type="button"
            onClick={() => setPanel(panel === "search" ? null : "search")}
            aria-pressed={panel === "search"}
            className="icon-btn"
            title="Search this channel"
            aria-label="Search this channel"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setPanel(panel === "details" ? null : "details")}
            aria-pressed={panel === "details"}
            className="icon-btn"
            title="Channel details"
            aria-label="Channel details"
          >
            <Info className="h-4 w-4" />
          </button>
        </PanelHeader>

        <div className="relative flex min-h-0 flex-1">
          <div className="relative flex min-w-0 flex-1 flex-col">
            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain [overflow-anchor:none]"
            >
              <div
                ref={contentRef}
                className="flex min-h-full flex-col justify-end px-1 pb-3 pt-6 sm:px-3"
              >
                {isLoading ? (
                  <MessagesSkeleton />
                ) : (
                  <>
                    {hasOlder ? (
                      <button
                        type="button"
                        onClick={loadOlder}
                        disabled={isLoadingMore}
                        className="mx-auto mb-2 rounded-md px-3 py-1.5 text-meta font-semibold text-brand-deep hover:bg-brand-soft disabled:opacity-60"
                      >
                        {isLoadingMore ? "Loading…" : "Show older messages"}
                      </button>
                    ) : (
                      <div className="px-2 pb-2 sm:px-3">
                        <h2 className="flex items-center gap-1.5 text-xl font-bold tracking-[-0.015em]">
                          <ChannelIcon channel={channel} className="h-5 w-5 text-fog" />
                          {channel.name}
                        </h2>
                        <p className="mt-1 max-w-[60ch] text-body text-fog">
                          {messages.length === 0
                            ? "No messages yet. Write the first one, or drop a file anywhere in this window."
                            : "This is where the channel starts."}
                        </p>
                      </div>
                    )}

                    {messages.map((message, index) => {
                      const previous = messages[index - 1];
                      const isNewDay =
                        !previous ||
                        !isSameDay(previous.createdAt, message.createdAt);
                      const isGrouped =
                        !isNewDay &&
                        previous.userName === message.userName &&
                        !message.replyToId &&
                        message.createdAt - previous.createdAt <
                          GROUP_WINDOW_MS;

                      return (
                        <div key={message._id}>
                          {isNewDay && (
                            <div className="flex items-center gap-3 px-2 pb-0 pt-5 sm:px-3">
                              <span className="text-meta font-semibold text-fog">
                                {formatDayLabel(message.createdAt)}
                              </span>
                              <span className="h-px flex-1 bg-line" />
                            </div>
                          )}
                          <MessageBubble
                            message={message}
                            currentUser={userName ?? undefined}
                            isGrouped={isGrouped}
                            isHighlighted={highlighted === message._id}
                            replyCount={lastCounts[message._id] ?? 0}
                            onJump={jumpTo}
                            onShowReplies={showReplies}
                          />
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </div>

            <div className="relative shrink-0 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-4">
              {hasUnseen && (
                <button
                  type="button"
                  onClick={() => scrollToEnd("smooth")}
                  className="absolute -top-11 left-1/2 z-10 inline-flex h-8 -translate-x-1/2 animate-sheet-in items-center gap-1.5 rounded-full bg-brand px-3.5 text-meta font-semibold text-brand-ink shadow-pop hover:bg-brand-hover"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                  New messages
                </button>
              )}
              <ChatInput
                handleRef={composerRef}
                channelId={channel._id}
                placeholder={`Message ${channel.name}`}
                onSend={handleSend}
              />
            </div>
          </div>

          {panel === "search" && (
            <ChannelSearch
              channelId={channel._id}
              onClose={() => setPanel(null)}
              onMessageSelect={jumpTo}
            />
          )}
          {panel === "details" && (
            <ChannelDetails
              channel={channel}
              workspaceId={workspaceId}
              onClose={() => setPanel(null)}
              onJumpToMessage={jumpTo}
            />
          )}
        </div>

        {isDragging && (
          <div className="pointer-events-none absolute inset-2 z-40 flex animate-fade-in items-center justify-center rounded-lg border-2 border-dashed border-brand bg-brand-soft/95">
            <div className="flex flex-col items-center text-center text-brand-deep">
              <Paperclip className="h-7 w-7" />
              <p className="mt-3 text-lg font-bold">
                Drop to attach to {channel.name}
              </p>
              <p className="mt-0.5 text-sm">
                Up to 10 files, 100 MB each. You can still write a message.
              </p>
            </div>
          </div>
        )}
      </div>
    </ReplyProvider>
  );
}

function MessagesSkeleton() {
  return (
    <div aria-label="Loading messages" className="space-y-6 px-2 sm:px-3">
      {["w-2/3", "w-1/2", "w-3/5", "w-1/3"].map((width) => (
        <div key={width} className="flex gap-3">
          <div className="skeleton h-9 w-9 rounded-lg" />
          <div className="flex-1 space-y-2 pt-0.5">
            <div className="skeleton h-3.5 w-28" />
            <div className={`skeleton h-3.5 ${width}`} />
          </div>
        </div>
      ))}
    </div>
  );
}
