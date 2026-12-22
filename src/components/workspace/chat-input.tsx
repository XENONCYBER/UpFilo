"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { CornerUpLeft, X } from "lucide-react";
import { toast } from "sonner";

import { AttachmentTray } from "./attachment-tray";
import type { EditorHandle, EditorValue } from "./editor";
import { useReply } from "../ReplyProvider";
import { Button } from "@/components/ui/button";
import { cleanupStoredFiles } from "@/features/shared/api/cleanup-files";
import {
  formatFileSize,
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  UploadedFile,
  uploadFiles,
  UploadProgress,
} from "@/lib/upload";
import { Id } from "../../../convex/_generated/dataModel";

const Editor = dynamic(() => import("./editor"), {
  ssr: false,
  loading: () => (
    <div className="h-[5.5rem] rounded-xl border border-line bg-paper" />
  ),
});

export const MAX_FILES_PER_MESSAGE = 10;

export interface OutgoingMessage {
  content: string;
  richContent?: Record<string, unknown>;
  replyToId?: Id<"messages">;
  replyToContent?: string;
  replyToUserName?: string;
}

export interface ComposerHandle {
  addFiles: (files: File[]) => void;
}

interface ChatInputProps {
  channelId: string;
  placeholder: string;
  /** Must reject when the message was not saved, so nothing typed is lost. */
  onSend: (message: OutgoingMessage) => Promise<void>;
  handleRef?: React.Ref<ComposerHandle>;
}

// Unsent files per channel, so switching channels does not drop them.
const pendingFiles = new Map<string, File[]>();

const draftKey = (channelId: string) => `upfilo-draft-${channelId}`;

const readDraft = (channelId: string) => {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(draftKey(channelId)) ?? "");
    return Array.isArray(parsed?.ops) ? parsed : undefined;
  } catch {
    return undefined;
  }
};

const writeDraft = (channelId: string, delta: unknown | null) => {
  try {
    if (delta) sessionStorage.setItem(draftKey(channelId), JSON.stringify(delta));
    else sessionStorage.removeItem(draftKey(channelId));
  } catch {
    // Storage can be full or blocked. Typing must go on.
  }
};

export function ChatInput({
  channelId,
  placeholder,
  onSend,
  handleRef,
}: ChatInputProps) {
  const [files, setFiles] = useState<File[]>(
    () => pendingFiles.get(channelId) ?? []
  );
  const [progress, setProgress] = useState<UploadProgress[]>([]);
  const [uploading, setUploading] = useState(false);
  const [draft] = useState(() => readDraft(channelId));
  const { replyingTo, setReplyingTo, clearReply } = useReply();

  const editorRef = useRef<EditorHandle | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  // Files that already reached storage. A retry only sends the ones that failed.
  const uploadedRef = useRef(new Map<File, UploadedFile>());

  useEffect(() => {
    if (files.length > 0) pendingFiles.set(channelId, files);
    else pendingFiles.delete(channelId);
  }, [files, channelId]);

  useEffect(() => {
    if (!uploading) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);

  useEffect(() => {
    if (replyingTo) editorRef.current?.focus();
  }, [replyingTo]);

  const addFiles = useCallback(
    (incoming: File[]) => {
      if (busyRef.current) {
        toast.error("Wait for the current upload to finish, then add more.");
        return;
      }
      const usable = incoming.filter((file) => {
        if (file.size === 0) {
          toast.error(`"${file.name}" is empty, so there is nothing to upload.`);
          return false;
        }
        if (file.size > MAX_FILE_SIZE_BYTES) {
          toast.error(
            `"${file.name}" is ${formatFileSize(file.size)}. The limit is ${MAX_FILE_SIZE_MB} MB per file.`
          );
          return false;
        }
        return true;
      });
      const room = MAX_FILES_PER_MESSAGE - files.length;
      if (usable.length > room) {
        toast.error(
          `A message holds ${MAX_FILES_PER_MESSAGE} files. ${usable.length - Math.max(room, 0)} not added; send those next.`
        );
      }
      if (room > 0 && usable.length > 0) {
        setFiles((current) =>
          [...current, ...usable].slice(0, MAX_FILES_PER_MESSAGE)
        );
        editorRef.current?.focus();
      }
    },
    [files.length]
  );

  useImperativeHandle(handleRef, () => ({ addFiles }), [addFiles]);

  const removeFile = (file: File) => {
    const stored = uploadedRef.current.get(file);
    uploadedRef.current.delete(file);
    setFiles((current) => current.filter((f) => f !== file));
    setProgress((current) => current.filter((p) => p.file !== file));
    if (stored) void cleanupStoredFiles([stored.url]);
  };

  /** Uploads what is missing. False means: stop, and keep everything here. */
  const uploadPending = async () => {
    const pending = files.filter((file) => !uploadedRef.current.has(file));
    if (pending.length === 0) return true;

    const controller = new AbortController();
    abortRef.current = controller;
    const settled = progress.filter((p) => p.status === "completed");
    setUploading(true);
    try {
      const { uploaded, failed } = await uploadFiles(
        pending,
        (next) => setProgress([...settled, ...next]),
        { signal: controller.signal }
      );
      const failedFiles = new Set(failed.map((f) => f.file));
      pending
        .filter((file) => !failedFiles.has(file))
        .forEach((file, i) => uploadedRef.current.set(file, uploaded[i]));

      if (controller.signal.aborted) {
        setProgress((current) =>
          current.filter((p) => p.status === "completed")
        );
        return false;
      }
      if (failed.length > 0) {
        toast.error(
          failed.length === 1
            ? failed[0].error
            : `${failed.length} files did not upload. ${failed[0].error}`,
          {
            description:
              "Nothing was sent. Press send to retry, or remove the file.",
            duration: 8000,
          }
        );
        return false;
      }
      return true;
    } finally {
      setUploading(false);
      abortRef.current = null;
    }
  };

  const handleSubmit = async ({ delta, text, mentions }: EditorValue) => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      if (files.length > 0 && !(await uploadPending())) return;

      const attachments = files.map((file) => {
        const { name, size, type, url } = uploadedRef.current.get(file)!;
        return { name, size, type, url };
      });
      const richContent: Record<string, unknown> = {};
      if (text) richContent.delta = delta;
      if (mentions.length > 0) richContent.mentions = mentions;
      if (attachments.length > 0) richContent.attachments = attachments;

      const sentReply = replyingTo;
      const sentFiles = files;

      // Clear first so the next message can be typed while this one saves.
      editorRef.current?.clear();
      setFiles([]);
      setProgress([]);
      clearReply();

      try {
        await onSend({
          content:
            text ||
            `Shared ${attachments.length} file${attachments.length === 1 ? "" : "s"}`,
          richContent,
          replyToId: sentReply?._id,
          replyToContent: sentReply?.content.slice(0, 200),
          replyToUserName: sentReply?.userName,
        });
        uploadedRef.current.clear();
        writeDraft(channelId, null);
      } catch (error) {
        console.error("Failed to send message:", error);
        editorRef.current?.restore(delta);
        setFiles(sentFiles);
        setReplyingTo(sentReply);
        toast.error("Message not sent. Check your connection and try again.");
      }
    } finally {
      busyRef.current = false;
    }
  };

  const progressByFile = useMemo(
    () => new Map(progress.map((p) => [p.file, p])),
    [progress]
  );

  return (
    <Editor
      handleRef={editorRef}
      placeholder={placeholder}
      defaultValue={draft}
      locked={uploading}
      hasFiles={files.length > 0}
      onFiles={addFiles}
      onSubmit={handleSubmit}
      onCancel={clearReply}
      onChange={({ delta, text }) =>
        writeDraft(channelId, text.trim() ? delta : null)
      }
      busyAction={
        uploading ? (
          <Button
            variant="outline"
            className="h-8"
            onClick={() => abortRef.current?.abort()}
          >
            Cancel upload
          </Button>
        ) : undefined
      }
    >
      {replyingTo && (
        <div className="flex items-center gap-2 border-b border-line py-1 pl-3.5 pr-1.5 text-meta">
          <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-fog" />
          <p className="min-w-0 flex-1 truncate text-fog">
            Replying to{" "}
            <span className="font-semibold text-ink">
              {replyingTo.userName}
            </span>
            : {replyingTo.content}
          </p>
          <button
            type="button"
            onClick={clearReply}
            className="icon-btn"
            aria-label="Cancel reply"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <AttachmentTray
        files={files}
        progress={progressByFile}
        uploading={uploading}
        onRemove={removeFile}
      />
    </Editor>
  );
}
