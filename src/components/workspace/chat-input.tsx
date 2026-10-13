import { useRef, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import Quill from "quill";
import { toast } from "sonner";
import { Id } from "../../../convex/_generated/dataModel";
import { uploadFiles, UploadedFile, UploadProgress, MAX_FILE_SIZE_BYTES, MAX_FILE_SIZE_MB, formatFileSize } from "@/lib/upload";
import { useMentionParser } from "./mentions";
import { useReply } from "../ReplyProvider";
import { ReplyPreview } from "../ReplyPreview";

const Editor = dynamic(() => import("@/components/workspace/editor"), {
  ssr: false,
});

interface ChatInputProps {
  channelId: string;
  placeholder: string;
  onSendMessage: (content: string, richContent?: any, replyData?: {
    replyToId: Id<"messages">;
    replyToContent: string;
    replyToUserName: string;
  }) => void;
  disabled?: boolean;
}

const readDraft = (channelId: string) => {
  try {
    const raw = sessionStorage.getItem(`upfilo-draft-${channelId}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    return parsed?.ops ? parsed : undefined;
  } catch {
    return undefined;
  }
};

export const ChatInput = ({
  channelId,
  placeholder,
  onSendMessage,
  disabled = false,
}: ChatInputProps) => {
  const [editorKey, setEditorKey] = useState(0);
  const [isPending, setIsPending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress[]>([]);
  const { parseMentions } = useMentionParser();
  const { replyingTo, clearReply } = useReply();

  const editorRef = useRef<Quill | null>(null);
  const draftKey = `upfilo-draft-${channelId}`;
  // Restored once per channel — ChatInput remounts on channel switch.
  const [initialDraft] = useState(() => readDraft(channelId));

  const handleDraftChange = useCallback(
    (body: string, plainText: string) => {
      try {
        if (plainText.trim().length === 0) {
          sessionStorage.removeItem(draftKey);
        } else {
          sessionStorage.setItem(draftKey, body);
        }
      } catch {
        // Draft persistence must never break typing.
      }
    },
    [draftKey]
  );

  const clearDraft = useCallback(() => {
    try {
      sessionStorage.removeItem(draftKey);
    } catch {
      // Ignore storage failures.
    }
  }, [draftKey]);

  const handleSubmit = async ({
    body,
    images,
  }: {
    body: string;
    images: File[];
  }) => {
    try {
      setIsPending(true);
      editorRef.current?.enable(false);

      // Parse the rich content from Quill
      let parsedContent: any = null;
      let plainTextContent = "";

      try {
        parsedContent = JSON.parse(body);
        // Extract plain text from Delta content
        if (parsedContent?.ops) {
          plainTextContent = parsedContent.ops
            .map((op: any) => (typeof op.insert === "string" ? op.insert : ""))
            .join("")
            .trim();
        }
      } catch (e) {
        // If parsing fails, treat as plain text
        plainTextContent = body.trim();
      }

      // Check if we have any content to send
      const hasTextContent = plainTextContent.length > 0;
      const hasFileContent = images.length > 0;

      if (!hasTextContent && !hasFileContent) {
        return; // Don't send empty messages
      }

      // Upload files to Backblaze B2 if any
      let uploadedFiles: UploadedFile[] = [];
      if (hasFileContent) {
        // Check sizes up front so oversized files fail fast with a clear
        // reason instead of a generic error after a long upload.
        const tooBig = images.filter((f) => f.size > MAX_FILE_SIZE_BYTES);
        const empty = images.filter((f) => f.size === 0);
        const sendable = images.filter(
          (f) => f.size > 0 && f.size <= MAX_FILE_SIZE_BYTES
        );
        tooBig.forEach((f) =>
          toast.error(
            `"${f.name}" is ${formatFileSize(f.size)}. Files must be ${MAX_FILE_SIZE_MB} MB or smaller.`
          )
        );
        empty.forEach((f) => toast.error(`"${f.name}" is empty.`));

        if (sendable.length > 0) {
          try {
            // Initialize progress state immediately to show pending files
            const initialProgress = sendable.map(file => ({
              file,
              progress: 0,
              status: 'pending' as const
            }));
            setUploadProgress(initialProgress);

            uploadedFiles = await uploadFiles(sendable, (progress) => {
              setUploadProgress([...progress]); // Create new array to trigger re-render
            });
            if (uploadedFiles.length > 0) {
              toast.success(
                `${uploadedFiles.length} file(s) uploaded successfully`
              );
            }
            // Clear progress after completion
            setTimeout(() => {
              setUploadProgress([]);
            }, 2000);
          } catch (error) {
            console.error("File upload failed:", error);
            toast.error(
              error instanceof Error ? error.message : "Failed to upload files."
            );
            // Clear progress on error too
            setUploadProgress([]);
            // Continue without files rather than failing completely
          }
        } else {
          setUploadProgress([]);
        }
      }

      // Prepare rich content object
      const richContent: any = {};

      // Nothing sendable (e.g. every file was too large): stop here
      // instead of posting an empty message.
      if (!hasTextContent && uploadedFiles.length === 0) {
        setEditorKey((prevKey) => prevKey + 1);
        return;
      }

      if (parsedContent && hasTextContent) {
        richContent.delta = parsedContent;
        
        // Extract mentions from the content
        const mentions = parseMentions(plainTextContent);
        if (mentions.length > 0) {
          richContent.mentions = mentions;
        }
      }

      if (uploadedFiles.length > 0) {
        richContent.attachments = uploadedFiles.map((file) => ({
          name: file.name,
          size: file.size,
          type: file.type,
          url: file.url, // Real URL from Backblaze B2
        }));
      }

      // Send the message
      const contentToSend = hasTextContent
        ? plainTextContent
        : uploadedFiles.length > 0
          ? `Shared ${uploadedFiles.length} file${uploadedFiles.length > 1 ? "s" : ""}`
          : "";

      // Prepare reply data if replying to a message
      const replyData = replyingTo ? {
        replyToId: replyingTo._id,
        replyToContent: replyingTo.content,
        replyToUserName: replyingTo.userName,
      } : undefined;

      await onSendMessage(
        contentToSend,
        Object.keys(richContent).length > 0 ? richContent : undefined,
        replyData
      );

      // Clear reply state after sending
      if (replyingTo) {
        clearReply();
      }

      // Sent — drop the saved draft for this channel.
      clearDraft();

      // Reset the editor AFTER everything is done for better UX
      setEditorKey((prevKey) => prevKey + 1);
    } catch (error) {
      console.error("Failed to send message:", error);
      toast.error("Failed to send message");
    } finally {
      setIsPending(false);
      editorRef.current?.enable(true);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <ReplyPreview />
      <Editor
        key={editorKey}
        placeholder={placeholder}
        onSubmit={handleSubmit}
        disabled={disabled || isPending}
        innerRef={editorRef}
        uploadProgress={uploadProgress}
        defaultValue={initialDraft}
        onContentChange={handleDraftChange}
      />
    </div>
  );
};
