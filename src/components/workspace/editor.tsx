import Quill, { QuillOptions } from "quill";
import { PiTextAa } from "react-icons/pi";
import "quill/dist/quill.snow.css";
import {
  MutableRefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import {
  ImageIcon,
  XIcon,
  AtSignIcon,
  FileText,
  Video,
  Music,
  FileIcon,
  Archive,
  Code,
  Check,
  Link,
} from "lucide-react";
import { MdSend } from "react-icons/md";
import { toast } from "sonner";
import { Delta, Op } from "quill/core";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { CircularProgress } from "@/components/ui/circular-progress";
import { UploadProgress } from "@/lib/upload";
import { MentionModule, registerMentionModule } from "@/lib/mention-module";
import { useGetAllWorkspaceUsers } from "@/features/workspaces/api/use-get-all-workspace-users";
import { useConvexWorkspaceId } from "@/hooks/use-convex-workspace-id";

// Register the mention module
registerMentionModule();

// Helper function to get file type icon
const getFileTypeIcon = (type: string, fileName: string) => {
  const extension = fileName.split(".").pop()?.toLowerCase();
  const iconClass = "size-5 text-fog";

  if (type.startsWith("video/")) {
    return <Video className={iconClass} />;
  } else if (type.startsWith("audio/")) {
    return <Music className={iconClass} />;
  } else if (type.startsWith("image/")) {
    return <ImageIcon className={iconClass} />;
  } else if (type === "application/pdf" || extension === "pdf") {
    return <FileText className={iconClass} />;
  } else if (["doc", "docx"].includes(extension || "")) {
    return <FileText className={iconClass} />;
  } else if (["txt", "rtf"].includes(extension || "")) {
    return <FileText className={iconClass} />;
  } else if (["zip", "rar", "7z", "tar", "gz"].includes(extension || "")) {
    return <Archive className={iconClass} />;
  } else if (
    [
      "js",
      "ts",
      "jsx",
      "tsx",
      "html",
      "css",
      "json",
      "xml",
      "py",
      "java",
      "cpp",
      "c",
    ].includes(extension || "")
  ) {
    return <Code className={iconClass} />;
  } else {
    return <FileIcon className={iconClass} />;
  }
};

// File type badge — soft wash surface, no colored fills
const getFileTypeStyles = (type: string, fileName: string) => {
  return { bgColor: "bg-wash border-b border-line" };
};

type EditorValue = {
  images: File[];
  body: string;
};

export const MAX_MESSAGE_LENGTH = 4000;
export const MAX_ATTACHMENTS_PER_MESSAGE = 10;

interface editorProps {
  onSubmit: ({ images, body }: EditorValue) => void;
  onCancel?: () => void;
  placeholder?: string;
  disabled?: boolean;
  defaultValue?: Delta | Op[];
  innerRef?: MutableRefObject<Quill | null>;
  variant?: "create" | "update";
  uploadProgress?: UploadProgress[];
  onContentChange?: (body: string, plainText: string) => void;
}

const Editor = ({
  onSubmit,
  onCancel,
  placeholder = "Write something",
  defaultValue = [],
  innerRef,
  variant = "create",
  disabled = false,
  uploadProgress = [],
  onContentChange,
}: editorProps) => {
  const [text, setText] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  const [images, setImages] = useState<File[]>([]);
  const [isToolbarVisible, setIsToolbarVisible] = useState(true);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkSelection, setLinkSelection] = useState<{
    index: number;
    length: number;
  } | null>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);

  const workspaceId = useConvexWorkspaceId();
  const { data: allUsers = [] } = useGetAllWorkspaceUsers({
    workspaceId: workspaceId!,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const submitRef = useRef(onSubmit);
  const placeholderRef = useRef(placeholder);
  const defaultValueRef = useRef(defaultValue);
  const quillRef = useRef<Quill | null>(null);
  const disabledRef = useRef(disabled);
  const mentionModuleRef = useRef<MentionModule | null>(null);
  const imagesRef = useRef<File[]>([]);
  const onContentChangeRef = useRef(onContentChange);
  const limitWarnedRef = useRef(false);

  const imageElementRef = useRef<HTMLInputElement>(null);

  // Helper function to get upload progress for a specific file
  const getFileProgress = (file: File) => {
    return uploadProgress.find(
      (p) => p.file.name === file.name && p.file.size === file.size
    );
  };

  useLayoutEffect(() => {
    submitRef.current = onSubmit;
    placeholderRef.current = placeholder;
    defaultValueRef.current = defaultValue;
    disabledRef.current = disabled;
    imagesRef.current = images;
    onContentChangeRef.current = onContentChange;
  });

  useEffect(() => {
    if (!containerRef.current || !workspaceId) return;

    const container = containerRef.current;
    const editorContainer = container.appendChild(
      container.ownerDocument.createElement("div")
    );

    const options: QuillOptions = {
      theme: "snow",
      placeholder: placeholderRef.current,
      modules: {
        toolbar: [
          ["bold", "italic", "underline", "strike"],
          ["code-block"],
          [{ list: "ordered" }, { list: "bullet" }],
        ],
        mention: {
          users: allUsers,
          onMentionSelect: (userName: string) => {
            console.log("Mentioned user:", userName);
          },
        },
        keyboard: {
          bindings: {
            enter: {
              key: "Enter",
              handler: () => {
                const selection = quill.getSelection();
                if (selection) {
                  const format = quill.getFormat(selection);
                  if (format["code-block"]) {
                    return true; // Let Quill handle newlines in code blocks natively
                  }
                }

                const text = quill.getText();
                const currentImages = imagesRef.current;

                const isEmpty =
                  currentImages.length === 0 &&
                  text.replace(/<(.|\n)*?>/g, "").trim().length === 0;

                if (isEmpty) return;

                const body = JSON.stringify(quill.getContents());
                submitRef.current?.({ body, images: currentImages });
              },
            },
            shift_enter: {
              key: "Enter",
              shiftKey: true,
              handler: () => {
                quill.insertText(quill.getSelection()?.index || 0, "\n");
              },
            },
          },
        },
      },
    };
    const quill = new Quill(editorContainer, options);
    quillRef.current = quill;
    quillRef.current.focus();

    // Get the mention module instance
    mentionModuleRef.current = quill.getModule("mention") as MentionModule;

    if (innerRef) {
      innerRef.current = quill;
    }

    quill.setContents(defaultValueRef.current);
    setText(quill.getText());
    quill.on(Quill.events.TEXT_CHANGE, () => {
      // Enforce the message length cap before anything else reads the text.
      const current = quill.getText();
      if (current.length - 1 > MAX_MESSAGE_LENGTH) {
        quill.deleteText(MAX_MESSAGE_LENGTH, current.length);
        if (!limitWarnedRef.current) {
          limitWarnedRef.current = true;
          toast.error(
            `Messages are limited to ${MAX_MESSAGE_LENGTH.toLocaleString()} characters.`
          );
        }
      } else if (current.length - 1 < MAX_MESSAGE_LENGTH - 100) {
        limitWarnedRef.current = false;
      }
      const nextText = quill.getText();
      setText(nextText);
      try {
        onContentChangeRef.current?.(
          JSON.stringify(quill.getContents()),
          nextText
        );
      } catch {
        // Draft persistence must never break typing.
      }
    });

    return () => {
      quill.off(Quill.events.TEXT_CHANGE);
      quill.off(Quill.events.SELECTION_CHANGE);
      if (mentionModuleRef.current) {
        mentionModuleRef.current.destroy();
        mentionModuleRef.current = null;
      }
      if (container) {
        container.innerHTML = "";
      }
      if (quillRef.current) {
        quillRef.current = null;
      }
      if (innerRef) {
        innerRef.current = null;
      }
    };
  }, [innerRef, workspaceId, allUsers]);

  // Update mention module when all users change
  useEffect(() => {
    if (mentionModuleRef.current && allUsers.length > 0) {
      mentionModuleRef.current.updateUsers(allUsers);
    }
  }, [allUsers]);

  const toogleToolbar = () => {
    setIsToolbarVisible((current) => !current);
    const toolbarElement = containerRef.current?.querySelector(".ql-toolbar");

    if (toolbarElement) {
      toolbarElement.classList.toggle("hidden");
    }
  };

  const triggerMention = () => {
    if (quillRef.current) {
      const selection = quillRef.current.getSelection();
      if (selection) {
        quillRef.current.insertText(selection.index, "@");
        quillRef.current.setSelection(selection.index + 1);
      }
    }
  };

  const handleLinkClick = () => {
    if (quillRef.current) {
      const selection = quillRef.current.getSelection();
      if (selection && selection.length > 0) {
        setLinkSelection(selection);
        setShowLinkInput(true);
        setTimeout(() => linkInputRef.current?.focus(), 50);
      } else {
        // Tell the user to select text first
        toast.error("Select some text first to add a link");
      }
    }
  };

  const handleLinkSubmit = () => {
    if (quillRef.current && linkSelection && linkUrl.trim()) {
      let url = linkUrl.trim();
      // Add https:// if no protocol specified
      if (!url.startsWith("http://") && !url.startsWith("https://")) {
        url = "https://" + url;
      }
      quillRef.current.formatText(
        linkSelection.index,
        linkSelection.length,
        "link",
        url
      );
      setShowLinkInput(false);
      setLinkUrl("");
      setLinkSelection(null);
      quillRef.current.focus();
    }
  };

  const handleLinkCancel = () => {
    setShowLinkInput(false);
    setLinkUrl("");
    setLinkSelection(null);
    quillRef.current?.focus();
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (disabled) return;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      if (Array.from(e.dataTransfer.items).some((item) => item.kind === "file")) {
        setIsDragging(true);
      }
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const addFiles = (newFiles: File[]) => {
    if (newFiles.length === 0) return;
    setImages((prev) => {
      if (prev.length >= MAX_ATTACHMENTS_PER_MESSAGE) {
        toast.error(
          `Max ${MAX_ATTACHMENTS_PER_MESSAGE} files per message. Send these first, then attach the rest.`
        );
        return prev;
      }
      const room = MAX_ATTACHMENTS_PER_MESSAGE - prev.length;
      if (newFiles.length > room) {
        toast.error(
          `Only room for ${room} more file${room === 1 ? "" : "s"} — max ${MAX_ATTACHMENTS_PER_MESSAGE} per message.`
        );
      }
      return [...prev, ...newFiles.slice(0, room)];
    });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = 0;
    setIsDragging(false);
    if (disabled) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(Array.from(e.dataTransfer.files));
    }
  };

  const isEmpty =
    text.replace(/<(.|\n)*?>/g, "").trim().length === 0 && images.length === 0;

  return (
    <div className="flex flex-col">
      <input
        type="file"
        accept="*/*"
        multiple
        ref={imageElementRef}
        onChange={(event) => {
          if (event.target.files) {
            addFiles(Array.from(event.target.files));
            // Reset so the same file can be picked again after removal.
            event.target.value = "";
          }
        }}
        className="hidden"
      />
      <div
        className={cn(
          "flex flex-col border border-neomorphic-border/40 rounded-xl transition-all duration-200 bg-neomorphic-bg relative",
          isDragging
            ? "border-brand-deep ring-2 ring-brand/30"
            : "focus-within:border-brand-deep/40"
        )}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {isDragging && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-neomorphic-bg/80 backdrop-blur-sm pointer-events-none rounded-xl">
            <div className="flex flex-col items-center gap-3 text-ink p-6 rounded-xl border-2 border-dashed border-line bg-wash">
              <div className="p-3 bg-accent-soft rounded-xl">
                <ImageIcon className="size-8 text-fog" />
              </div>
              <p className="font-semibold text-sm">
                Drop files to attach to message
              </p>
            </div>
          </div>
        )}
        <div ref={containerRef} className="h-full ql-custom min-h-[60px]" />
        {images.length > 0 && (
          <div className="p-2 bg-wash border-t border-line">
            <div className="flex flex-wrap gap-2">
              {images.map((file, index) => {
                const fileProgress = getFileProgress(file);
                const isUploading = fileProgress?.status === "uploading";
                const isCompleted = fileProgress?.status === "completed";
                const isError = fileProgress?.status === "error";

                return (
                  <div key={index} className="relative group">
                    <div className="relative size-14 flex items-center justify-center border border-neomorphic-border/40 rounded-lg overflow-hidden bg-neomorphic-bg transition-transform duration-200 hover:scale-105">
                      {/* Media Content */}
                      <div className="absolute inset-0 group-hover:opacity-0 transition-opacity duration-200">
                        {file.type.startsWith("image/") ? (
                          <Image
                            src={URL.createObjectURL(file)}
                            alt="Uploaded"
                            fill
                            className={cn(
                              "object-cover rounded-lg",
                              isUploading ? "opacity-50" : "opacity-100"
                            )}
                          />
                        ) : (
                          <div
                            className={cn(
                              "flex flex-col items-center justify-center h-full w-full relative rounded-lg",
                              isUploading ? "opacity-50" : "opacity-100",
                              getFileTypeStyles(file.type, file.name).bgColor
                            )}
                          >
                            {/* File size label - top right corner */}
                            <div className="absolute top-1 right-1 bg-paper/85 text-[8px] font-medium px-1.5 py-0.5 rounded-full text-center leading-none text-ink border border-line">
                              {(file.size / 1024 / 1024).toFixed(1)}MB
                            </div>

                            {/* File icon - centered and larger */}
                            <div className="flex items-center justify-center mb-1 transform scale-110">
                              {getFileTypeIcon(file.type, file.name)}
                            </div>

                            {/* File extension only - no overlap */}
                            <div className="text-[10px] font-semibold text-ink text-center leading-none">
                              {file.name.split(".").pop()}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Hover overlay - covers entire container */}
                      <div className="absolute inset-0 bg-neomorphic-bg/90 opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-lg flex items-center justify-center backdrop-blur-sm">
                        <button
                          onClick={() => {
                            setImages((prev) =>
                              prev.filter((_, i) => i !== index)
                            );
                          }}
                          className="rounded-md p-2 text-fog hover:bg-wash hover:text-destructive transition-all duration-200"
                          title="Remove file"
                        >
                          <XIcon className="size-5" />
                        </button>
                      </div>

                      {/* Upload Progress Overlay */}
                      {fileProgress &&
                        (isUploading || fileProgress.status === "pending") && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-20">
                            <CircularProgress
                              value={fileProgress.progress}
                              size={32}
                              strokeWidth={3}
                              className="text-white"
                            />
                          </div>
                        )}

                      {/* Completed Indicator */}
                      {isCompleted && (
                        <div className="absolute top-1 left-1 bg-paper text-brand rounded-full p-0.5 border border-line z-20">
                          <Check className="w-3 h-3" />
                        </div>
                      )}

                      {/* Error Indicator */}
                      {isError && (
                        <div className="absolute top-1 left-1 bg-paper text-destructive rounded-full p-0.5 border border-line shadow-card z-20">
                          <XIcon className="w-3 h-3" />
                        </div>
                      )}
                    </div>
                    <div className="mt-0.5 max-w-[56px]">
                      <p className="text-[9px] text-neomorphic-text-secondary truncate text-center">
                        {file.name}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div className="flex px-2 py-2 z-[5] gap-x-1 items-center border-t border-neomorphic-border/30 bg-neomorphic-surface/20 flex-wrap">
          {/* Link Input - shows inline when adding link */}
          {showLinkInput && (
            <div className="flex items-center gap-1 bg-neomorphic-surface/80 rounded-lg px-2 py-1 border border-neomorphic-border/50 mr-2">
              <Link className="size-3.5 text-brand-deep flex-shrink-0" />
              <input
                ref={linkInputRef}
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleLinkSubmit();
                  } else if (e.key === "Escape") {
                    handleLinkCancel();
                  }
                }}
                placeholder="Enter URL..."
                className="bg-transparent border-none outline-none text-sm text-neomorphic-text placeholder:text-neomorphic-text-secondary w-32 sm:w-48"
              />
              <button
                onClick={handleLinkSubmit}
                className="text-xs px-2 py-0.5 bg-brand text-brand-ink rounded hover:bg-brand-bright transition-colors"
              >
                Save
              </button>
              <button
                onClick={handleLinkCancel}
                className="p-0.5 hover:bg-neomorphic-surface rounded transition-colors"
              >
                <XIcon className="size-3.5 text-neomorphic-text-secondary" />
              </button>
            </div>
          )}
          <button
            disabled={disabled}
            onClick={toogleToolbar}
            className="p-1.5 rounded-md hover:bg-neomorphic-surface/60 hover:text-brand-deep transition-colors text-neomorphic-text-secondary"
            title={
              isToolbarVisible
                ? "Hide formatting toolbar"
                : "Show formatting toolbar"
            }
          >
            <PiTextAa className="size-4" />
          </button>
          <button
            disabled={disabled}
            onClick={triggerMention}
            className="p-1.5 rounded-md hover:bg-neomorphic-surface/60 hover:text-electric-purple transition-colors text-neomorphic-text-secondary"
            title="Mention a user (@)"
          >
            <AtSignIcon className="size-4" />
          </button>
          <button
            disabled={disabled || showLinkInput}
            onClick={handleLinkClick}
            className={cn(
              "p-1.5 rounded-md transition-colors",
              showLinkInput
                ? "bg-accent/20 text-ink"
                : "hover:bg-neomorphic-surface/60 hover:text-brand-deep text-neomorphic-text-secondary"
            )}
            title="Add link (select text first)"
          >
            <Link className="size-4" />
          </button>
          {variant === "create" && (
            <button
              disabled={disabled}
              onClick={() => imageElementRef.current?.click()}
              className="p-1.5 rounded-md hover:bg-neomorphic-surface/60 hover:text-brand-deep transition-colors text-neomorphic-text-secondary"
              title="Attach files (images, videos, documents)"
            >
              <ImageIcon className="size-4" />
            </button>
          )}
          {variant === "update" && (
            <div className="ml-auto flex items-center gap-x-2">
              <button
                onClick={onCancel}
                disabled={disabled}
                className="px-4 py-1.5 text-sm font-medium text-neomorphic-text-secondary hover:text-neomorphic-text hover:bg-neomorphic-surface rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                disabled={disabled || isEmpty}
                onClick={() => {
                  onSubmit({
                    body: JSON.stringify(quillRef.current?.getContents()),
                    images,
                  });
                }}
                className="px-4 py-1.5 text-sm font-medium bg-brand text-brand-ink rounded-lg hover:bg-brand-bright transition-colors"
              >
                Save
              </button>
            </div>
          )}
          {variant === "create" && text.trim().length > MAX_MESSAGE_LENGTH * 0.8 && (
            <span className="mr-1 text-[11px] tabular-nums text-fog">
              {text.trim().length.toLocaleString()} /{" "}
              {MAX_MESSAGE_LENGTH.toLocaleString()}
            </span>
          )}
          {variant === "create" && (
            <button
              disabled={disabled || isEmpty}
              onClick={() => {
                onSubmit({
                  body: JSON.stringify(quillRef.current?.getContents()),
                  images,
                });
              }}
              className={cn(
                "ml-auto p-2 rounded-lg transition-all duration-200 min-w-[36px] min-h-[36px] flex items-center justify-center",
                isEmpty || disabled
                  ? "bg-neomorphic-surface/50 text-neomorphic-text-secondary/40 cursor-not-allowed"
                  : "bg-brand text-brand-ink hover:bg-brand-bright"
              )}
              title={
                isEmpty ? "Type a message to send" : "Send message (Enter)"
              }
            >
              <MdSend className="size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Editor;
