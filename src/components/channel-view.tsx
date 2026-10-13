"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { MessageBubble } from "./workspace/message-bubble";
import { ChatInput } from "./workspace/chat-input";
import { Button } from "@/components/ui/button";
import {
  Hash,
  Users,
  Pin,
  Search,
  User,
  MoreVertical,
  MessageSquare,
  X,
} from "lucide-react";
import { ChannelSearch } from "./ChannelSearch";
import { ReplyProvider } from "./ReplyProvider";
import { useGetMessages } from "@/features/messages/api/use-get-messages";
import { useConvex, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { ChannelDetails } from "./channel-details";
import { useSendMessage } from "@/features/messages/api/use-send-message";
import { useUserSession } from "./user-session-provider";
import { Id } from "../../convex/_generated/dataModel";
import { UploadedFile } from "@/lib/upload";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Message {
  _id: Id<"messages">;
  channelId: Id<"channels">;
  content: string;
  userId: string;
  userName: string;
  createdAt: number;
  updatedAt?: number;
  isEdited: boolean;
}

interface ChannelViewProps {
  channelId: string;
  workspaceId?: string;
  channelName: string;
  channelType?: "text" | "voice" | "announcement" | "private" | "user";
  className?: string;
  highlightedMessageId?: string | null;
  onHighlightClear?: () => void;
}

export function ChannelView({
  channelId,
  workspaceId,
  channelName,
  channelType = "text",
  className,
  highlightedMessageId,
  onHighlightClear,
}: ChannelViewProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileChatExpanded, setIsMobileChatExpanded] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [localHighlightedId, setLocalHighlightedId] = useState<string | null>(
    null
  );
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatInputContainerRef = useRef<HTMLDivElement>(null);
  const [currentChannelId, setCurrentChannelId] = useState<string>("");
  const [previousMessageCount, setPreviousMessageCount] = useState(0);
  const { userName } = useUserSession();
  const convex = useConvex();

  const PAGE_SIZE = 50;
  const GROUP_WINDOW_MS = 5 * 60 * 1000;
  const NEAR_BOTTOM_PX = 120;

  // Older history pages, oldest first. Prepend-only; never reordered.
  const [olderMessages, setOlderMessages] = useState<any[]>([]);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [historyExhausted, setHistoryExhausted] = useState(false);
  // True while the user sits at the bottom of the list. Auto-scroll
  // only fires in that case (or for your own sends).
  const nearBottomRef = useRef(true);

  // Check for mobile device
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Handle click outside to collapse mobile chat
  useEffect(() => {
    if (!isMobile || !isMobileChatExpanded) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        chatInputContainerRef.current &&
        !chatInputContainerRef.current.contains(event.target as Node)
      ) {
        setIsMobileChatExpanded(false);
      }
    };

    // Add slight delay to prevent immediate close on button click
    const timeoutId = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isMobile, isMobileChatExpanded]);

  // Validate channelId before making the query
  const isValidChannelId = channelId && channelId.trim() !== "";
  const convexChannelId = isValidChannelId
    ? (channelId as Id<"channels">)
    : null;

  // Backend integration - only fetch if we have a valid channel ID
  const { data: messages, isLoading } = useGetMessages({
    channelId: convexChannelId,
  });
  const { mutate: sendMessage, isPending: isSending } = useSendMessage({
    channelId: convexChannelId,
  });

  const handleSendMessage = async (
    content: string,
    richContent?: any,
    replyData?: {
      replyToId: Id<"messages">;
      replyToContent: string;
      replyToUserName: string;
    }
  ) => {
    if (!userName || !content.trim()) return;

    try {
      // Send the message with rich content and reply data
      await sendMessage({
        content: content.trim(),
        userName: userName,
        richContent: richContent,
        replyToId: replyData?.replyToId,
        replyToContent: replyData?.replyToContent,
        replyToUserName: replyData?.replyToUserName,
      });

      // Scroll to bottom after sending message (smooth)
      setTimeout(scrollToBottomSmooth, 100);
    } catch (error) {
      console.error("Failed to send message:", error);
      toast.error("Failed to send message");
    }
  };

  // Transform backend messages to the format expected by MessageBubble
  const transformedMessages = messages || [];

  // Auto-scroll to bottom function (instant - for opening channels)
  const scrollToBottomInstant = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "auto" });
    }
  };

  // Auto-scroll to bottom function (smooth - for new messages)
  const scrollToBottomSmooth = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  // Track channel changes and message count
  useEffect(() => {
    if (channelId !== currentChannelId) {
      setCurrentChannelId(channelId);
      setPreviousMessageCount(0);
      setOlderMessages([]);
      setHistoryExhausted(false);
      setLoadingOlder(false);
      nearBottomRef.current = true;
    }
  }, [channelId, currentChannelId]);

  // Auto-scroll when opening a channel (instant)
  useEffect(() => {
    if (
      isValidChannelId &&
      !isLoading &&
      channelId === currentChannelId &&
      transformedMessages.length > 0
    ) {
      // Instant scroll when opening a channel
      setTimeout(scrollToBottomInstant, 50);
      setPreviousMessageCount(transformedMessages.length);
    }
  }, [
    channelId,
    currentChannelId,
    isValidChannelId,
    isLoading,
    transformedMessages.length,
  ]);

  // Auto-scroll when new messages arrive — but only while the user is
  // already at the bottom. Reading history must never be yanked away.
  useEffect(() => {
    if (
      transformedMessages.length > previousMessageCount &&
      previousMessageCount > 0 &&
      nearBottomRef.current
    ) {
      // Smooth scroll for new messages
      setTimeout(scrollToBottomSmooth, 50);
    }
    setPreviousMessageCount(transformedMessages.length);
  }, [transformedMessages.length, previousMessageCount]);

  const handleScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    nearBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  };

  // Full ordered list: paged history first, live tail last.
  const allMessages = [...olderMessages, ...transformedMessages];
  const oldestLoadedAt =
    allMessages.length > 0 ? allMessages[0].createdAt : undefined;

  // Reply counts for visible messages in one round-trip. Pinned to
  // stable data references so the query doesn't churn every render.
  const visibleMessageIds = useMemo(
    () =>
      [...olderMessages, ...transformedMessages].map(
        (m: any) => m._id as Id<"messages">
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [olderMessages, messages]
  );
  const replyCounts = useQuery(
    api.messages.getReplyCounts,
    convexChannelId && visibleMessageIds.length > 0
      ? { replyIds: visibleMessageIds }
      : "skip"
  );

  // Prepend one history page above `cursor`, keeping the viewport stable.
  const prependOlder = async (cursor: number): Promise<any[]> => {
    if (!convexChannelId) return [];
    const batch = await convex.query(api.messages.getMessages, {
      channelId: convexChannelId,
      limit: PAGE_SIZE,
      before: cursor,
    });
    if (batch.length === 0) {
      setHistoryExhausted(true);
      return [];
    }
    const el = messagesContainerRef.current;
    const beforeHeight = el?.scrollHeight ?? 0;
    const beforeTop = el?.scrollTop ?? 0;
    setOlderMessages((prev) => [...batch, ...prev]);
    if (batch.length < PAGE_SIZE) setHistoryExhausted(true);
    // Restore viewport after paint so the list doesn't jump.
    requestAnimationFrame(() => {
      if (el) el.scrollTop = beforeTop + (el.scrollHeight - beforeHeight);
    });
    return batch;
  };

  const handleLoadOlder = async () => {
    if (loadingOlder || historyExhausted || oldestLoadedAt === undefined)
      return;
    setLoadingOlder(true);
    try {
      await prependOlder(oldestLoadedAt);
    } catch (error) {
      console.error("Failed to load older messages:", error);
      toast.error("Could not load older messages");
    } finally {
      setLoadingOlder(false);
    }
  };

  // Make sure a message id is rendered, paging backwards if needed.
  const ensureMessageLoaded = async (messageId: string): Promise<boolean> => {
    if (document.getElementById(`message-${messageId}`)) return true;
    let cursor = oldestLoadedAt;
    for (let page = 0; page < 3 && cursor !== undefined; page++) {
      try {
        const batch = await prependOlder(cursor);
        if (batch.length === 0) break;
        cursor = batch[0].createdAt;
        if (batch.some((m: any) => m._id === messageId)) return true;
      } catch (error) {
        console.error("Failed to page history:", error);
        break;
      }
    }
    return !!document.getElementById(`message-${messageId}`);
  };

  const scrollToMessage = (messageId: string) => {
    setLocalHighlightedId(messageId);
    // Let React paint (possibly after a prepend) before scrolling.
    setTimeout(() => {
      document
        .getElementById(`message-${messageId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
    setTimeout(() => {
      setLocalHighlightedId(null);
      onHighlightClear?.();
    }, 3000);
  };

  const jumpToMessage = async (messageId: string) => {
    const loaded = await ensureMessageLoaded(messageId);
    if (loaded) {
      scrollToMessage(messageId);
    } else {
      toast.error("That message is older than the loaded history");
    }
  };

  const handleShowReplies = async (messageId: Id<"messages">) => {
    try {
      const replies = await convex.query(api.messages.getReplies, {
        replyToId: messageId,
      });
      if (replies.length === 0) {
        toast.error("No replies found");
        return;
      }
      // Jump to the most recent reply in the thread.
      await jumpToMessage(replies[replies.length - 1]._id);
    } catch (error) {
      console.error("Failed to load replies:", error);
      toast.error("Could not load replies");
    }
  };

  // Handle highlighted message from search
  useEffect(() => {
    if (highlightedMessageId && !isLoading && transformedMessages.length > 0) {
      jumpToMessage(highlightedMessageId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightedMessageId, isLoading, transformedMessages.length]);

  const sameDay = (a: number, b: number) => {
    const da = new Date(a);
    const db = new Date(b);
    return (
      da.getFullYear() === db.getFullYear() &&
      da.getMonth() === db.getMonth() &&
      da.getDate() === db.getDate()
    );
  };

  const dayLabel = (timestamp: number) => {
    const now = new Date();
    const then = new Date(timestamp);
    const startOf = (d: Date) =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round(
      (startOf(now) - startOf(then)) / (24 * 60 * 60 * 1000)
    );
    if (diffDays <= 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    return then.toLocaleDateString([], {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
  };

  // Messenger-style grouping: same sender, close together, same day,
  // and neither side breaks the flow with a reply quote.
  const shouldGroup = (prev: any, current: any) => {
    if (!prev) return false;
    if (prev.userName !== current.userName) return false;
    if ((current as any).replyToId) return false;
    if (!sameDay(prev.createdAt, current.createdAt)) return false;
    return current.createdAt - prev.createdAt < GROUP_WINDOW_MS;
  };

  const getChannelIcon = () => {
    switch (channelType) {
      case "voice":
        return <Users className="h-4 w-4" />;
      case "announcement":
        return <Pin className="h-4 w-4" />;
      case "private":
        return <Users className="h-4 w-4" />;
      case "user":
        return <User className="h-4 w-4" />;
      default:
        return <Hash className="h-4 w-4" />;
    }
  };

  // If channelId is not valid, show a placeholder
  if (!isValidChannelId) {
    return (
      <div className={`flex flex-col h-full ${className}`}>
        <div className="flex flex-1 items-center justify-center bg-paper px-6">
          <div className="w-full max-w-md py-12">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft">
              <Hash className="h-5 w-5 text-ink" />
            </div>
            <h3 className="mt-4 text-xl font-semibold tracking-tight">
              Choose a channel
            </h3>
            <p className="mt-1.5 text-[15px] leading-relaxed text-fog">
              Pick one from the sidebar, or create a new one for your topic.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ReplyProvider>
      <div
        className={`relative flex min-h-0 flex-col h-full ${className}`}
        style={{ maxHeight: "100%" }}
      >
        {/* Channel Header - Fixed height, fixed on mobile */}
        <header
          className={cn(
            "relative z-20 flex h-14 min-h-[56px] flex-shrink-0 items-center justify-between gap-2 border-b border-line bg-paper px-3 sm:px-4",
            isMobile && "sticky top-0"
          )}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="flex min-w-0 flex-1 items-baseline gap-1.5 sm:gap-2">
              <h2 className="min-w-0 truncate font-display text-base font-semibold leading-tight tracking-tight text-ink sm:text-[22px]">
                {channelType === "user" ? channelName : `#${channelName}`}
              </h2>
              <span className="hidden shrink-0 text-[13px] text-fog sm:inline">
                {channelType === "private"
                  ? "Private channel"
                  : channelType === "user"
                    ? "Direct message"
                    : `${transformedMessages.length} messages`}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            {/* Channel Actions */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="h-8 w-8 rounded-lg text-fog hover:bg-wash hover:text-ink"
              title="Search in channel"
            >
              <Search className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsDetailsOpen(true)}
              className="h-8 w-8 rounded-lg text-fog hover:bg-wash hover:text-ink"
              title="Channel details"
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </div>

          {/* Search Component */}
          <ChannelSearch
            channelId={convexChannelId}
            isOpen={isSearchOpen}
            onClose={() => setIsSearchOpen(false)}
            onMessageSelect={(messageId) => {
              setIsSearchOpen(false);
              jumpToMessage(messageId);
            }}
          />
        </header>

        {/* Messages Area - Takes remaining space, scrollable */}
        <main
          ref={messagesContainerRef}
          onScroll={handleScroll}
          className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 sm:px-6 custom-scrollbar"
        >
          <div>
            {/* Channel intro — plain, one line */}
            <div className="border-b border-line py-8">
              <h3 className="text-lg font-semibold tracking-tight">
                {channelType === "user" ? channelName : `#${channelName}`}
              </h3>
              <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-fog">
                This is the start of the conversation
                {channelType === "private"
                  ? ". Only members can see it."
                  : ". Say hello and share the first file."}
              </p>
            </div>

            {/* Messages */}
            {isLoading ? (
              <div className="space-y-8 py-4">
                {[...Array(5)].map((_, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-4 px-2 animate-pulse opacity-60"
                  >
                    <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-[#21262d] shrink-0" />
                    <div className="flex-1 space-y-2.5 py-1">
                      <div className="flex items-center gap-3">
                        <div className="h-4 w-24 bg-slate-200 dark:bg-[#21262d] rounded-md" />
                        <div className="h-3 w-12 bg-slate-100 dark:bg-[#30363d] rounded-md" />
                      </div>
                      <div className="space-y-2">
                        <div className="h-4 w-3/4 bg-slate-100 dark:bg-[#30363d] rounded-md" />
                        <div className="h-4 w-1/2 bg-slate-100 dark:bg-[#30363d] rounded-md" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <>
                {/* Older history lives above the live tail */}
                {transformedMessages.length >= PAGE_SIZE && !historyExhausted && (
                  <div className="flex justify-center py-2">
                    <button
                      onClick={handleLoadOlder}
                      disabled={loadingOlder}
                      className="rounded-lg border border-line bg-paper px-3 py-1.5 text-sm font-medium text-fog hover:bg-wash hover:text-ink disabled:opacity-50"
                    >
                      {loadingOlder ? "Loading..." : "Load older messages"}
                    </button>
                  </div>
                )}
                {allMessages.map((message, index) => {
                  const prevMessage =
                    index > 0 ? allMessages[index - 1] : null;
                  const showDayDivider =
                    !prevMessage ||
                    !sameDay(prevMessage.createdAt, message.createdAt);
                  const isGrouped = shouldGroup(prevMessage, message);
                  const isHighlighted = localHighlightedId === message._id;

                  return (
                    <div key={`day-${message._id}`}>
                      {showDayDivider && (
                        <div className="flex items-center gap-3 py-4">
                          <div className="h-px flex-1 bg-line" />
                          <span className="rounded-full border border-line bg-paper px-3 py-1 text-xs font-medium text-fog">
                            {dayLabel(message.createdAt)}
                          </span>
                          <div className="h-px flex-1 bg-line" />
                        </div>
                      )}
                      <div
                        key={message._id}
                        id={`message-${message._id}`}
                        className={cn(
                          "transition-all duration-500 rounded-lg",
                          isHighlighted &&
                            "bg-brand-soft ring-2 ring-brand"
                        )}
                      >
                        <MessageBubble
                          message={message}
                          currentUserId={userName || undefined}
                          isGrouped={isGrouped}
                          onReplyJump={(replyToId) =>
                            jumpToMessage(replyToId)
                          }
                          replyCount={replyCounts?.[message._id] ?? 0}
                          onShowReplies={(replyToId) =>
                            handleShowReplies(replyToId)
                          }
                        />
                      </div>
                    </div>
                  );
                })}
                {/* Extra spacing before scroll target */}
                <div className="h-4" />
                {/* Invisible element to scroll to */}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>
        </main>

        {/* Message Input - Fixed at bottom, never overlaps */}
        {/* Mobile: Show button to expand, Desktop: Always show full input */}
        <footer className="flex-shrink-0 border-t border-line bg-paper">
          {/* Mobile collapsed state - just a button */}
          {isMobile && !isMobileChatExpanded && (
            <div className="px-4 py-3">
              <button
                onClick={() => setIsMobileChatExpanded(true)}
                className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-line bg-wash px-4 py-3 text-fog"
              >
                <MessageSquare className="h-5 w-5" />
                <span className="text-sm font-medium">
                  Write a message
                </span>
              </button>
            </div>
          )}

          {/* Mobile expanded state - full chat input with close button */}
          {isMobile && isMobileChatExpanded && (
            <div
              ref={chatInputContainerRef}
              className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] shadow-pop"
            >
              <div className="flex items-center justify-between border-b border-line px-4 py-2">
                <span className="text-sm font-medium text-fog">
                  Message #{channelName}
                </span>
                <button
                  onClick={() => setIsMobileChatExpanded(false)}
                  className="rounded-lg p-1.5 text-fog hover:bg-wash hover:text-ink"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="px-4 py-2 max-h-[50vh] overflow-y-auto">
                <ChatInput
                  key={channelId}
                  channelId={channelId}
                  placeholder={`Message ${channelName.length > 15 ? channelName.substring(0, 15) + "..." : "#" + channelName}`}
                  onSendMessage={(content, richContent, replyData) => {
                    handleSendMessage(content, richContent, replyData);
                    setIsMobileChatExpanded(false);
                  }}
                  disabled={isSending}
                />
              </div>
            </div>
          )}

          {/* Desktop: Always show full input */}
          {!isMobile && (
            <div className="px-4 py-2">
              <ChatInput
                key={channelId}
                channelId={channelId}
                placeholder={`Message ${channelName.length > 15 ? channelName.substring(0, 15) + "..." : "#" + channelName}`}
                onSendMessage={handleSendMessage}
                disabled={isSending}
              />
            </div>
          )}
        </footer>

        {/* Channel details drawer */}
        {isDetailsOpen && convexChannelId && workspaceId && (
          <ChannelDetails
            channelId={convexChannelId}
            workspaceId={workspaceId as Id<"workspaces">}
            onClose={() => setIsDetailsOpen(false)}
            onJumpToMessage={(messageId) => {
              setIsDetailsOpen(false);
              jumpToMessage(messageId);
            }}
          />
        )}
      </div>
    </ReplyProvider>
  );
}
