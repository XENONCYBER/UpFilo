"use client";

// Updated MessageBubble with Neumorphic Design

import {
  Check,
  File,
  Image,
  Video,
  Music,
  FileText,
  Reply,
  MoreVertical,
  Pencil,
  Trash2,
  Copy,
  Pin,
  PinOff,
  Download,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { getUserColor, getUserInitials } from "@/lib/user-colors";
import { Id } from "../../../convex/_generated/dataModel";
import { useMentionParser } from "./mentions";
import { useReply } from "../ReplyProvider";
import { useState, useRef, useEffect } from "react";
import { useEditMessage } from "@/features/messages/api/use-edit-message";
import { useDeleteMessage } from "@/features/messages/api/use-delete-message";
import { toast } from "sonner";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus, vs } from "react-syntax-highlighter/dist/esm/styles/prism";
import { useTheme } from "next-themes";

const Editor = dynamic(() => import("./editor"), { ssr: false });

interface RichContent {
  type?: "rich";
  delta?: any;
  attachments?: Array<{
    name: string;
    url: string;
    type: string;
    size?: number;
  }>;
}

interface Message {
  _id: Id<"messages">;
  channelId: Id<"channels">;
  content: string;
  userId: string;
  userName: string;
  createdAt: number;
  updatedAt?: number;
  isEdited?: boolean;
  richContent?: RichContent;
  userAvatar?: string;
  _creationTime: number;
  // Reply fields
  replyToId?: Id<"messages">;
  replyToContent?: string;
  replyToUserName?: string;
  replyToDeleted?: boolean;
  // Pin state
  isPinned?: boolean;
}

interface MessageBubbleProps {
  message: Message;
  currentUserId?: string;
  isGrouped?: boolean; // True if this is a continuation message from the same user
  onReplyJump?: (messageId: Id<"messages">) => void;
  replyCount?: number;
  onShowReplies?: (messageId: Id<"messages">) => void;
}

const CodeBlock = ({ content }: { content: string }) => {
  const [copied, setCopied] = useState(false);
  const { theme } = useTheme();

  const onCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col my-2 rounded-lg border border-neomorphic-border/40 overflow-hidden bg-neomorphic-surface/60 dark:bg-[#161b22]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-neomorphic-bg/50 border-b border-neomorphic-border/40 relative z-10">
        <span className="text-xs text-fog font-medium">Code</span>
        <button
          onClick={onCopy}
          className="flex items-center gap-1.5 text-xs text-neomorphic-text-secondary hover:text-brand-deep transition-colors px-2 py-1 rounded-md hover:bg-neomorphic-surface focus:outline-none z-10"
          title="Copy code"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-brand-deep" />
              <span className="text-brand-deep font-medium">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span className="font-medium">Copy</span>
            </>
          )}
        </button>
      </div>
      <div className={cn("overflow-x-auto text-[13px]", theme === "dark" || theme === "system" ? "bg-[#1e1e1e]" : "bg-white")}>
        <SyntaxHighlighter
          language="typescript" // Defaulting to typescript, but ideally autodetected
          style={theme === "dark" || theme === "system" ? vscDarkPlus : vs}
          customStyle={{
            margin: 0,
            padding: "1rem",
            background: "transparent",
            fontSize: "13px",
            lineHeight: "1.5",
          }}
          wrapLines={true}
        >
          {content}
        </SyntaxHighlighter>
      </div>
    </div>
  );
};

export function MessageBubble({
  message,
  currentUserId,
  isGrouped = false,
  onReplyJump,
  replyCount = 0,
  onShowReplies,
}: MessageBubbleProps) {
  const isMine = message.userName === currentUserId;
  const { renderTextWithMentions, parseMentions } = useMentionParser();
  const { setReplyingTo } = useReply();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const { mutate: editMessage, isPending: isEditPending } = useEditMessage();
  const { mutate: deleteMessage, isPending: isDeletePending } =
    useDeleteMessage();
  const pinMessage = useMutation(api.messages.pinMessage);
  const unpinMessage = useMutation(api.messages.unpinMessage);

  const timestamp = new Date(message.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  // Close the actions menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const handleReply = () => {
    setReplyingTo({
      _id: message._id,
      content: message.content,
      userName: message.userName,
      createdAt: message.createdAt,
    });
    closeMenu();
  };

  const handleCopyText = async () => {
    closeMenu();
    try {
      await navigator.clipboard.writeText(message.content);
      toast.success("Message copied");
    } catch (error) {
      toast.error("Could not copy message");
    }
  };

  const handleTogglePin = async () => {
    closeMenu();
    try {
      if (message.isPinned) {
        await unpinMessage({ messageId: message._id });
        toast.success("Message unpinned");
      } else {
        await pinMessage({ messageId: message._id });
        toast.success("Message pinned");
      }
    } catch (error) {
      toast.error("Failed to update pin");
      console.error("Pin error:", error);
    }
  };

  const handleStartEdit = () => {
    setIsEditing(true);
    closeMenu();
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
  };

  const handleSaveEdit = async ({
    body,
  }: {
    body: string;
    images: File[];
  }) => {
    let plainTextContent = "";
    let parsedContent: any = null;
    try {
      parsedContent = JSON.parse(body);
      if (parsedContent?.ops) {
        plainTextContent = parsedContent.ops
          .map((op: any) => (typeof op.insert === "string" ? op.insert : ""))
          .join("")
          .trim();
      }
    } catch (e) {
      plainTextContent = body.trim();
    }

    // Attachment-only messages have no editable text — keep the old content
    // rather than blanking the message.
    const hasAttachments =
      (message.richContent?.attachments?.length || 0) > 0;
    if (!plainTextContent && !hasAttachments) {
      toast.error("Message cannot be empty");
      return;
    }
    const contentToSave =
      plainTextContent || message.content;

    if (
      contentToSave === message.content &&
      JSON.stringify(parsedContent) ===
        JSON.stringify(message.richContent?.delta)
    ) {
      setIsEditing(false);
      return;
    }

    try {
      await editMessage({
        messageId: message._id,
        content: contentToSave,
        userName: currentUserId || "",
        richContent: plainTextContent
          ? {
              ...(message.richContent || {}),
              delta: parsedContent,
              mentions: parseMentions(plainTextContent),
            }
          : message.richContent,
      });
      setIsEditing(false);
      toast.success("Message edited");
    } catch (error) {
      toast.error("Failed to edit message");
      console.error("Edit error:", error);
    }
  };

  const handleDelete = async () => {
    try {
      const result = await deleteMessage({
        messageId: message._id,
        userName: currentUserId || "",
      });
      // Free the message's storage in the background — a storage failure
      // must not fail the delete itself.
      const fileUrls = (result as any)?.fileUrls as string[] | undefined;
      if (fileUrls && fileUrls.length > 0) {
        fetch("/api/deleteFiles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileUrls }),
        }).catch((error) =>
          console.error("Failed to clean up message files:", error)
        );
      }
      setShowDeleteConfirm(false);
      toast.success("Message deleted");
    } catch (error) {
      toast.error("Failed to delete message");
      console.error("Delete error:", error);
    }
  };

  // Process delta ops into structured blocks (code blocks, lists, paragraphs)
  const processDeltaOps = (ops: any[]) => {
    const lines: { ops: any[]; attributes: any }[] = [];
    let currentLineOps: any[] = [];

    // First pass: break ops into lines
    ops.forEach((op) => {
      if (typeof op.insert !== "string") {
        currentLineOps.push(op);
        return;
      }

      const text = op.insert;
      let start = 0;
      let newlineIndex = text.indexOf("\n");

      while (newlineIndex !== -1) {
        const lineText = text.substring(start, newlineIndex);
        if (lineText.length > 0) {
          currentLineOps.push({ ...op, insert: lineText });
        }

        lines.push({
          ops: currentLineOps,
          attributes: op.attributes || {},
        });

        currentLineOps = [];
        start = newlineIndex + 1;
        newlineIndex = text.indexOf("\n", start);
      }

      const remainingText = text.substring(start);
      if (remainingText.length > 0) {
        currentLineOps.push({ ...op, insert: remainingText });
      }
    });

    if (currentLineOps.length > 0) {
      lines.push({ ops: currentLineOps, attributes: {} });
    }

    // Second pass: group lines into blocks
    const result: any[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      if (line.attributes["code-block"]) {
        const codeLines: string[] = [];
        while (i < lines.length && lines[i].attributes["code-block"]) {
          const lineText = lines[i].ops.map((o) => o.insert).join("");
          codeLines.push(lineText);
          i++;
        }
        result.push({
          type: "code-block",
          content: codeLines.join("\n"),
        });
        continue;
      }

      if (line.attributes.list) {
        const listType = line.attributes.list;
        const listItems: { content: any[]; attrs: any }[] = [];
        while (i < lines.length && lines[i].attributes.list === listType) {
          listItems.push({
            content: lines[i].ops,
            attrs: lines[i].attributes,
          });
          i++;
        }
        result.push({
          type: "list",
          listType,
          items: listItems,
        });
        continue;
      }

      result.push({
        type: "paragraph",
        ops: line.ops,
      });
      i++;
    }

    return result;
  };

  // Helper to apply inline formatting to text
  const applyInlineFormatting = (
    text: string,
    attrs: any,
    key: string
  ): React.ReactNode => {
    let element: React.ReactNode = renderTextWithMentions(text);

    if (attrs.bold) {
      element = <strong>{element}</strong>;
    }
    if (attrs.italic) {
      element = <em>{element}</em>;
    }
    if (attrs.underline) {
      element = <u>{element}</u>;
    }
    if (attrs.strike) {
      element = <s>{element}</s>;
    }
    if (attrs.code) {
      element = (
        <code className="rounded bg-wash px-1.5 py-0.5 font-mono text-[13px] text-ink">
          {element}
        </code>
      );
    }
    if (attrs.link) {
      // Ensure URL has proper protocol
      let url = attrs.link;
      if (
        url &&
        !url.match(/^https?:\/\//i) &&
        !url.startsWith("mailto:") &&
        !url.startsWith("tel:")
      ) {
        url = "https://" + url;
      }
      element = (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand underline decoration-brand/30 underline-offset-2 hover:decoration-brand"
        >
          {element}
        </a>
      );
    }

    return <span key={key}>{element}</span>;
  };

  // Render a processed block
  const renderBlock = (block: any, index: number): React.ReactNode => {
    if (block.type === "code-block") {
      return <CodeBlock key={`codeblock-${index}`} content={block.content} />;
    }

    const renderOps = (ops: any[], parentKey: string) => {
      return ops.map((op, i) => {
        if (typeof op.insert === "string") {
          return applyInlineFormatting(
            op.insert,
            op.attributes || {},
            `${parentKey}-${i}`
          );
        }
        return null;
      });
    };

    if (block.type === "list") {
      const ListTag = block.listType === "ordered" ? "ol" : "ul";
      const listClass =
        block.listType === "ordered"
          ? "list-decimal ml-4 my-1"
          : "list-disc ml-4 my-1";

      return (
        <ListTag key={`list-${index}`} className={listClass}>
          {block.items.map((item: any, itemIndex: number) => (
            <li key={`li-${index}-${itemIndex}`} className="pl-1">
              {renderOps(item.content, `li-content-${index}-${itemIndex}`)}
            </li>
          ))}
        </ListTag>
      );
    }

    if (block.type === "paragraph") {
      if (block.ops.length === 0) {
        return <div key={`p-${index}`} className="h-4" />;
      }
      return (
        <div key={`p-${index}`} className="min-h-[20px]">
          {renderOps(block.ops, `p-${index}`)}
        </div>
      );
    }

    return null;
  };

  const renderMessageContent = () => {
    // If there's rich content with Delta, try to parse it for mentions and formatting
    if (message.richContent?.delta) {
      try {
        const delta = message.richContent.delta;
        if (delta.ops) {
          // Process ops into structured blocks
          const processedBlocks = processDeltaOps(delta.ops);

          return (
            <div className="mb-0 whitespace-pre-wrap break-words">
              {processedBlocks.map((block: any, index: number) =>
                renderBlock(block, index)
              )}
            </div>
          );
        }
      } catch (e) {
        console.error("Error parsing delta content:", e);
      }
    }

    // Fallback to regular content parsing
    return (
      <div className="mb-0 whitespace-pre-wrap break-words">
        {renderTextWithMentions(message.content)}
      </div>
    );
  };

  const renderRichContent = () => {
    if (!message.richContent) return null;

    return (
      <div className="mt-2">
        {/* Render attachments */}
        {message.richContent.attachments &&
          message.richContent.attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {message.richContent.attachments.map((attachment, index) => (
                <div
                  key={index}
                  className="group/attachment relative flex flex-col overflow-hidden rounded-lg border border-neomorphic-border/40 bg-neomorphic-surface/20 transition-colors hover:bg-neomorphic-surface/40 hover:border-brand-deep/30 max-w-[200px]"
                >
                  {/* Preview Section */}
                  <div className="relative aspect-video w-full overflow-hidden bg-black/5 dark:bg-white/5 max-h-[120px]">
                    {attachment.type.startsWith("image/") ? (
                      <div
                        className="h-full w-full cursor-pointer transition-transform duration-300 group-hover/attachment:scale-105"
                        onClick={() => setLightboxSrc(attachment.url)}
                      >
                        <img
                          src={attachment.url}
                          alt={attachment.name}
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            const img = e.target as HTMLImageElement;
                            img.style.display = "none";
                          }}
                        />
                      </div>
                    ) : attachment.type.startsWith("video/") ? (
                      <video
                        src={attachment.url}
                        controls
                        className="h-full w-full bg-black object-contain"
                        preload="metadata"
                      />
                    ) : attachment.type.startsWith("audio/") ? (
                      <div className="flex h-full w-full items-center justify-center bg-wash">
                        <Music className="h-8 w-8 text-purple-500 opacity-80" />
                        <audio
                          src={attachment.url}
                          controls
                          className="absolute bottom-1 left-1 right-1 w-[calc(100%-8px)] h-8"
                        />
                      </div>
                    ) : attachment.type === "application/pdf" ||
                      attachment.name.toLowerCase().endsWith(".pdf") ? (
                      <div className="flex h-full w-full items-center justify-center bg-wash">
                        <FileText className="h-8 w-8 text-red-500 opacity-80" />
                      </div>
                    ) : attachment.type === "text/plain" ||
                      attachment.name.toLowerCase().endsWith(".txt") ||
                      attachment.name.toLowerCase().endsWith(".md") ||
                      attachment.name.toLowerCase().endsWith(".json") ||
                      attachment.name.toLowerCase().endsWith(".xml") ||
                      attachment.name.toLowerCase().endsWith(".csv") ? (
                      <div
                        className="h-full w-full cursor-pointer transition-transform duration-300 group-hover/attachment:scale-105 bg-white dark:bg-[#0d1117] p-2 overflow-hidden"
                        onClick={() => window.open(attachment.url, "_blank")}
                      >
                        <div className="h-full w-full text-[6px] leading-tight text-slate-600 dark:text-slate-400 font-mono opacity-60">
                          {/* Text file preview placeholder */}
                          <div className="space-y-0.5">
                            <div className="h-1 bg-slate-300 dark:bg-slate-600 w-full rounded"></div>
                            <div className="h-1 bg-slate-300 dark:bg-slate-600 w-4/5 rounded"></div>
                            <div className="h-1 bg-slate-300 dark:bg-slate-600 w-full rounded"></div>
                            <div className="h-1 bg-slate-300 dark:bg-slate-600 w-3/4 rounded"></div>
                            <div className="h-1 bg-slate-300 dark:bg-slate-600 w-full rounded"></div>
                            <div className="h-1 bg-slate-300 dark:bg-slate-600 w-2/3 rounded"></div>
                            <div className="h-1 bg-slate-300 dark:bg-slate-600 w-full rounded"></div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-wash">
                        <File className="h-8 w-8 text-blue-500 opacity-80" />
                      </div>
                    )}

                    {/* Overlay Actions */}
                    <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/40 opacity-0 backdrop-blur-[2px] transition-opacity duration-200 group-hover/attachment:opacity-100 pointer-events-none group-hover/attachment:pointer-events-auto">
                      <a
                        href={attachment.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={attachment.name}
                        className="rounded-full bg-white/10 p-1.5 text-white backdrop-blur-md transition-colors hover:bg-white/20"
                        title="Download"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" x2="12" y1="15" y2="3" />
                        </svg>
                      </a>
                      {(attachment.type.startsWith("image/") ||
                        attachment.type === "application/pdf" ||
                        attachment.name.toLowerCase().endsWith(".pdf") ||
                        attachment.type === "text/plain" ||
                        attachment.name.toLowerCase().endsWith(".txt") ||
                        attachment.name.toLowerCase().endsWith(".md") ||
                        attachment.name.toLowerCase().endsWith(".json") ||
                        attachment.name.toLowerCase().endsWith(".xml") ||
                        attachment.name.toLowerCase().endsWith(".csv")) && (
                        <button
                          onClick={() => window.open(attachment.url, "_blank")}
                          className="rounded-full bg-white/10 p-1.5 text-white backdrop-blur-md transition-colors hover:bg-white/20"
                          title="View Fullscreen"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M15 3h6v6" />
                            <path d="M10 14 21 3" />
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* File Info */}
                  <div className="flex items-center gap-2 p-2">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-neomorphic-surface">
                      {attachment.type.startsWith("image/") ? (
                        <Image className="h-3.5 w-3.5 text-blue-500" />
                      ) : attachment.type.startsWith("video/") ? (
                        <Video className="h-3.5 w-3.5 text-green-500" />
                      ) : attachment.type.startsWith("audio/") ? (
                        <Music className="h-3.5 w-3.5 text-purple-500" />
                      ) : attachment.type === "application/pdf" ||
                        attachment.name.toLowerCase().endsWith(".pdf") ? (
                        <FileText className="h-3.5 w-3.5 text-red-500" />
                      ) : attachment.type === "text/plain" ||
                        attachment.name.toLowerCase().endsWith(".txt") ||
                        attachment.name.toLowerCase().endsWith(".md") ||
                        attachment.name.toLowerCase().endsWith(".json") ||
                        attachment.name.toLowerCase().endsWith(".xml") ||
                        attachment.name.toLowerCase().endsWith(".csv") ? (
                        <FileText className="h-3.5 w-3.5 text-blue-500" />
                      ) : (
                        <File className="h-3.5 w-3.5 text-slate-500 dark:text-[#8d96a0]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate text-xs font-medium text-neomorphic-text"
                        title={attachment.name}
                      >
                        {attachment.name}
                      </p>
                      {attachment.size && (
                        <p className="text-[10px] text-neomorphic-text-secondary">
                          {(attachment.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
      </div>
    );
  };

  return (
    <div
      className={cn(
        "group relative flex items-start rounded-lg px-4 transition-colors hover:bg-wash/70",
        isGrouped ? "-mt-0.5" : "mt-1.5 pt-2"
      )}
    >
      {/* Avatar - Hidden for grouped messages, but space preserved.
          Grouped rows reveal a compact timestamp on hover instead. */}
      <div className="mr-3 flex w-8 flex-shrink-0 items-start justify-center pt-0.5">
        {!isGrouped ? (
          <div
            className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-semibold text-white"
            style={{ backgroundColor: getUserColor(message.userName) }}
          >
            {getUserInitials(message.userName)}
          </div>
        ) : (
          <span
            className="whitespace-nowrap text-[10px] tabular-nums text-fog opacity-0 transition-opacity group-hover:opacity-100"
            title={new Date(message.createdAt).toLocaleString()}
          >
            {new Date(message.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })}
          </span>
        )}
      </div>

      {/* Message Content */}
      <div className="flex-1 min-w-0 relative">
        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && (
          <div className="absolute inset-0 bg-neomorphic-bg/95 backdrop-blur-sm rounded-lg z-20 flex items-center justify-center">
            <div className="bg-neomorphic-surface border border-neomorphic-border rounded-xl p-4 shadow-lg max-w-xs">
              <p className="text-sm text-neomorphic-text mb-3">
                Delete this message?
              </p>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-3 py-1.5 text-xs rounded-lg bg-neomorphic-bg hover:bg-neomorphic-surface transition-colors text-neomorphic-text"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeletePending}
                  className="px-3 py-1.5 text-xs rounded-lg bg-destructive hover:bg-destructive/90 transition-colors text-destructive-foreground disabled:opacity-50"
                >
                  {isDeletePending ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Message Actions - Positioned as overlay */}
        {!isEditing && (
          <div className="absolute -top-2 right-0 z-10 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100 max-md:opacity-100">
            <div
              ref={menuRef}
              className="relative flex items-center gap-0.5 rounded-lg border border-line bg-paper p-0.5 shadow-card"
            >
              <button
                onClick={handleReply}
                className="p-1.5 hover:bg-brand-soft rounded-md transition-colors text-neomorphic-text-secondary hover:text-brand-deep"
                title="Reply"
              >
                <Reply className="h-3.5 w-3.5" />
              </button>
              {isMine && (
                <button
                  onClick={handleStartEdit}
                  className="p-1.5 hover:bg-brand-soft rounded-md transition-colors text-neomorphic-text-secondary hover:text-brand-deep"
                  title="Edit message"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className={cn(
                  "p-1.5 rounded-md transition-colors text-neomorphic-text-secondary hover:text-neomorphic-text",
                  menuOpen ? "bg-brand-soft" : "hover:bg-neomorphic-surface-hover"
                )}
                title="More actions"
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-20 mt-1 w-44 overflow-hidden rounded-lg border border-line bg-paper p-1 shadow-pop"
                >
                  <button
                    role="menuitem"
                    onClick={handleReply}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-ink hover:bg-wash"
                  >
                    <Reply className="h-4 w-4 text-fog" />
                    Reply
                  </button>
                  <button
                    role="menuitem"
                    onClick={handleCopyText}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-ink hover:bg-wash"
                  >
                    <Copy className="h-4 w-4 text-fog" />
                    Copy text
                  </button>
                  <button
                    role="menuitem"
                    onClick={handleTogglePin}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-ink hover:bg-wash"
                  >
                    {message.isPinned ? (
                      <>
                        <PinOff className="h-4 w-4 text-fog" />
                        Unpin
                      </>
                    ) : (
                      <>
                        <Pin className="h-4 w-4 text-fog" />
                        Pin
                      </>
                    )}
                  </button>
                  {isMine && (
                    <>
                      <button
                        role="menuitem"
                        onClick={handleStartEdit}
                        className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-ink hover:bg-wash"
                      >
                        <Pencil className="h-4 w-4 text-fog" />
                        Edit
                      </button>
                      <button
                        role="menuitem"
                        onClick={() => {
                          closeMenu();
                          setShowDeleteConfirm(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        {/* Reply Preview - shown if this message is a reply. Clicking
            jumps back to the original message. */}
        {message.replyToId &&
          message.replyToContent &&
          message.replyToUserName && (
            <button
              onClick={() => onReplyJump?.(message.replyToId!)}
              title="Jump to original message"
              className="mb-2 block w-full border-l-4 border-brand-deep bg-neomorphic-surface/40 rounded-r-xl p-2.5 text-left transition-colors hover:bg-brand-soft/60"
            >
              <div className="flex items-center gap-2 mb-1">
                <Reply className="h-3 w-3 shrink-0 text-brand-deep" />
                <div
                  className="w-4 h-4 rounded-full flex items-center justify-center shadow-sm"
                  style={{
                    backgroundColor: getUserColor(message.replyToUserName),
                  }}
                >
                  <span className="text-[8px] font-bold text-white">
                    {getUserInitials(message.replyToUserName)}
                  </span>
                </div>
                <span className="text-xs font-semibold text-neomorphic-text">
                  {message.replyToUserName}
                </span>
                {message.replyToDeleted && (
                  <span className="text-[11px] italic text-neomorphic-text-secondary">
                    Original message deleted
                  </span>
                )}
              </div>
              <p className="text-xs text-neomorphic-text-secondary truncate pl-5">
                {message.replyToContent.length > 60
                  ? message.replyToContent.substring(0, 60) + "..."
                  : message.replyToContent}
              </p>
            </button>
          )}

        {/* Bubble wrapper: gradient for own messages, surface for others */}
        <div
          className={cn(
            isMine ? "text-neomorphic-text" : "text-neomorphic-text"
          )}
        >
          {/* Message Header - Hidden for grouped messages */}
          {!isGrouped && (
            <div className="flex items-baseline space-x-2 mb-0.5">
              <span
                className={cn(
                  "font-semibold text-sm hover:underline cursor-pointer",
                  isMine ? "text-brand-deep" : "text-neomorphic-text"
                )}
              >
                {message.userName}
              </span>
              <span className="text-xs text-neomorphic-text-secondary/60">
                {timestamp}
              </span>
              {message.isEdited && (
                <span
                  className="text-xs italic text-neomorphic-text-secondary/50"
                  title={
                    message.updatedAt
                      ? `Edited ${new Date(message.updatedAt).toLocaleString()}`
                      : "Edited"
                  }
                >
                  (edited)
                </span>
              )}
              {message.isPinned && (
                <span
                  className="inline-flex items-center gap-1 text-xs text-neomorphic-text-secondary/70"
                  title="Pinned message"
                >
                  <Pin className="h-3 w-3" />
                  Pinned
                </span>
              )}
            </div>
          )}

          {/* Message Body - rich-text edit preserves formatting */}
          {isEditing ? (
            <div className="rounded-xl border border-line bg-paper">
              <Editor
                variant="update"
                defaultValue={
                  message.richContent?.delta?.ops
                    ? message.richContent.delta
                    : [{ insert: message.content }]
                }
                onSubmit={handleSaveEdit}
                onCancel={handleCancelEdit}
                disabled={isEditPending}
              />
            </div>
          ) : (
            <div className="text-sm leading-normal text-neomorphic-text">
              {renderMessageContent()}
              {renderRichContent()}
              {replyCount > 0 && (
                <button
                  onClick={() => onShowReplies?.(message._id)}
                  className="mt-1.5 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-xs font-medium text-brand-deep hover:bg-brand-soft"
                >
                  <Reply className="h-3 w-3" />
                  {replyCount} {replyCount === 1 ? "reply" : "replies"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Image lightbox */}
      <Dialog open={lightboxSrc !== null} onOpenChange={() => setLightboxSrc(null)}>
        <DialogContent className="max-w-4xl p-3">
          {lightboxSrc && (
            <div className="space-y-2">
              <img
                src={lightboxSrc}
                alt={message.content || "Shared image"}
                className="max-h-[75vh] w-full rounded-lg bg-black object-contain"
              />
              <div className="flex items-center justify-between gap-3 px-1">
                <p className="truncate text-sm text-fog">
                  {message.content || "Shared image"}
                </p>
                <a
                  href={lightboxSrc}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="flex shrink-0 items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-sm font-medium text-ink hover:bg-wash"
                >
                  <Download className="h-4 w-4" />
                  Download
                </a>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
