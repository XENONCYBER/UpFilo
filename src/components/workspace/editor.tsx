"use client";

import Quill, { Delta } from "quill";
import "quill/dist/quill.snow.css";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AtSign, Link2, Paperclip, SendHorizontal, Type, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useGetAllWorkspaceUsers } from "@/features/workspaces/api/use-get-all-workspace-users";
import { useConvexWorkspaceId } from "@/hooks/use-convex-workspace-id";
import { findMentions, MentionMenu } from "@/lib/mention-module";
import { cn } from "@/lib/utils";

export const MAX_MESSAGE_LENGTH = 4000;

/** Convex stores plain objects only, not instances of Quill's Delta class. */
const plainDelta = (quill: Quill): { ops: unknown[] } =>
  JSON.parse(JSON.stringify(quill.getContents()));

export interface EditorValue {
  delta: { ops: unknown[] };
  text: string;
  mentions: string[];
}

export interface EditorHandle {
  clear: () => void;
  restore: (delta: { ops: unknown[] }) => void;
  focus: () => void;
}

interface EditorProps {
  onSubmit: (value: EditorValue) => void;
  onCancel?: () => void;
  onChange?: (value: Pick<EditorValue, "delta" | "text">) => void;
  /** Files pasted or picked. Leave out to hide the attach button. */
  onFiles?: (files: File[]) => void;
  hasFiles?: boolean;
  placeholder?: string;
  /** Locks the text, for example while files upload. */
  locked?: boolean;
  /** Replaces the send button while something is in flight. */
  busyAction?: React.ReactNode;
  defaultValue?: { ops: unknown[] };
  handleRef?: React.RefObject<EditorHandle | null>;
  variant?: "create" | "update";
  children?: React.ReactNode;
}

const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

const Editor = ({
  onSubmit,
  onCancel,
  onChange,
  onFiles,
  hasFiles = false,
  placeholder = "Write something",
  locked = false,
  busyAction,
  defaultValue,
  handleRef,
  variant = "create",
  children,
}: EditorProps) => {
  const [length, setLength] = useState(0);
  const [toolbar, setToolbar] = useState(false);
  const [link, setLink] = useState<{ index: number; length: number } | null>(
    null
  );
  const [linkUrl, setLinkUrl] = useState("");

  const workspaceId = useConvexWorkspaceId();
  const { data: users } = useGetAllWorkspaceUsers({
    workspaceId: workspaceId!,
  });

  const hostRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const quillRef = useRef<Quill | null>(null);
  const mentionsRef = useRef<MentionMenu | null>(null);
  const namesRef = useRef<string[]>([]);
  const latest = useRef({ onSubmit, onCancel, onChange, hasFiles });

  // The Quill instance lives as long as this component. Everything that
  // changes is read through refs: rebuilding the editor on new props (or on
  // every incoming message) throws away what the person is typing.
  useLayoutEffect(() => {
    latest.current = { onSubmit, onCancel, onChange, hasFiles };
  });

  const submit = () => {
    const quill = quillRef.current;
    if (!quill || !quill.isEnabled()) return;
    const text = quill.getText().trim();
    if (!text && !latest.current.hasFiles) return;
    latest.current.onSubmit({
      delta: plainDelta(quill),
      text,
      mentions: [
        ...new Set(findMentions(text, namesRef.current).map((m) => m.name)),
      ],
    });
  };
  const submitRef = useRef(submit);
  submitRef.current = submit;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const mount = host.appendChild(document.createElement("div"));

    const quill = new Quill(mount, {
      theme: "snow",
      placeholder,
      // No image format: pictures go up as files. Embedded as base64 they
      // exceed the 1 MB message limit and the send fails.
      formats: [
        "bold",
        "italic",
        "underline",
        "strike",
        "code",
        "code-block",
        "list",
        "link",
      ],
      modules: {
        toolbar: [
          ["bold", "italic", "underline", "strike"],
          ["code", "code-block"],
          [{ list: "ordered" }, { list: "bullet" }],
        ],
        uploader: { mimetypes: [], handler: () => {} },
        keyboard: {
          bindings: {
            enter: {
              key: "Enter",
              handler: (_range: unknown, context: { format: object }) => {
                if (mentionsRef.current?.isOpen) {
                  mentionsRef.current.choose();
                  return false;
                }
                // Phones have no Shift+Enter, so Enter stays a line break.
                if ("code-block" in context.format || isTouch()) return true;
                submitRef.current();
                return false;
              },
            },
            submitAnywhere: {
              key: "Enter",
              shortKey: true,
              handler: () => {
                submitRef.current();
                return false;
              },
            },
            mentionUp: {
              key: "ArrowUp",
              handler: () => {
                if (!mentionsRef.current?.isOpen) return true;
                mentionsRef.current.move(-1);
                return false;
              },
            },
            mentionDown: {
              key: "ArrowDown",
              handler: () => {
                if (!mentionsRef.current?.isOpen) return true;
                mentionsRef.current.move(1);
                return false;
              },
            },
            mentionTab: {
              key: "Tab",
              handler: () => {
                if (!mentionsRef.current?.isOpen) return true;
                mentionsRef.current.choose();
                return false;
              },
            },
            escape: {
              key: "Escape",
              handler: () => {
                if (mentionsRef.current?.isOpen) mentionsRef.current.close();
                else latest.current.onCancel?.();
                return false;
              },
            },
          },
        },
      },
    });
    quillRef.current = quill;
    quill.root.setAttribute("role", "textbox");
    quill.root.setAttribute("aria-multiline", "true");
    quill.root.setAttribute("aria-label", placeholder);
    host.querySelectorAll<HTMLButtonElement>(".ql-toolbar button").forEach((button) => {
      const name = [...button.classList]
        .find((c) => c.startsWith("ql-") && c !== "ql-active")
        ?.slice(3);
      const label = `${button.value === "ordered" ? "numbered " : button.value === "bullet" ? "bulleted " : ""}${name}`;
      button.setAttribute("aria-label", label);
      button.title = label;
    });

    if (defaultValue) quill.setContents(new Delta(defaultValue.ops as never));
    setLength(quill.getText().trim().length);

    let warned = false;
    quill.on("text-change", () => {
      if (quill.getLength() - 1 > MAX_MESSAGE_LENGTH) {
        quill.deleteText(MAX_MESSAGE_LENGTH, quill.getLength(), "silent");
        if (!warned) {
          warned = true;
          toast.error(
            `Messages stop at ${MAX_MESSAGE_LENGTH.toLocaleString()} characters. Attach longer text as a file.`
          );
        }
      } else {
        warned = false;
      }
      const text = quill.getText();
      setLength(text.trim().length);
      latest.current.onChange?.({
        delta: plainDelta(quill),
        text,
      });
    });

    mentionsRef.current = new MentionMenu(quill, namesRef.current);

    if (handleRef) {
      handleRef.current = {
        clear: () => quill.setContents(new Delta(), "api"),
        restore: (delta) => {
          if (quill.getText().trim() === "") {
            quill.setContents(new Delta(delta.ops as never), "api");
          }
        },
        focus: () => quill.focus(),
      };
    }
    // Focusing on a phone would throw the keyboard over the messages.
    if (variant === "update" || !isTouch()) {
      quill.setSelection(quill.getLength(), 0);
    }

    return () => {
      mentionsRef.current?.destroy();
      mentionsRef.current = null;
      quillRef.current = null;
      if (handleRef) handleRef.current = null;
      host.replaceChildren();
    };
    // Built once; see the note above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    namesRef.current = (users ?? []).map(
      (user: { userName: string }) => user.userName
    );
    mentionsRef.current?.setNames(namesRef.current);
  }, [users]);

  useEffect(() => {
    quillRef.current?.enable(!locked);
  }, [locked]);

  const startMention = () => {
    const quill = quillRef.current;
    const range = quill?.getSelection(true);
    if (!quill || !range) return;
    const before = range.index > 0 ? quill.getText(range.index - 1, 1) : " ";
    const insert = /\s/.test(before) ? "@" : " @";
    quill.insertText(range.index, insert, "user");
    quill.setSelection(range.index + insert.length, 0, "user");
  };

  const applyLink = () => {
    const quill = quillRef.current;
    const raw = linkUrl.trim();
    if (!quill || !link || !raw) return;
    const url = /^(https?:\/\/|mailto:)/i.test(raw) ? raw : `https://${raw}`;
    if (link.length > 0) {
      quill.formatText(link.index, link.length, "link", url, "user");
      quill.setSelection(link.index + link.length, 0);
    } else {
      quill.insertText(link.index, raw, "link", url, "user");
      quill.setSelection(link.index + raw.length, 0);
    }
    closeLink();
  };

  const closeLink = () => {
    setLink(null);
    setLinkUrl("");
    quillRef.current?.focus();
  };

  // Office apps put a picture of the text next to the text itself, so files
  // only win when there is no plain text on the clipboard.
  const handlePaste = (event: React.ClipboardEvent) => {
    const files = Array.from(event.clipboardData.files);
    if (!onFiles || files.length === 0) return;
    if (event.clipboardData.getData("text/plain")) return;
    event.preventDefault();
    event.stopPropagation();
    const stamp = new Date()
      .toLocaleString("sv-SE")
      .replace(/:/g, ".");
    onFiles(
      files.map((file, index) =>
        file.name === "image.png"
          ? new File(
              [file],
              `Pasted image ${stamp}${files.length > 1 ? ` ${index + 1}` : ""}.png`,
              { type: file.type }
            )
          : file
      )
    );
  };

  const canSend = !locked && (length > 0 || hasFiles);

  return (
    <div
      data-toolbar={toolbar}
      onPasteCapture={handlePaste}
      className="composer rounded-xl border border-line bg-paper transition-colors focus-within:border-brand/70"
    >
      {children}
      <div ref={hostRef} className={cn(locked && "opacity-60")} />

      {link && (
        <div className="mx-2 mb-1 flex items-center gap-1.5 rounded-lg bg-wash p-1.5">
          <Link2 className="ml-1.5 h-4 w-4 shrink-0 text-fog" />
          <input
            autoFocus
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              } else if (e.key === "Escape") {
                e.stopPropagation();
                closeLink();
              }
            }}
            inputMode="url"
            aria-label="Link address"
            placeholder="Paste a link"
            className="h-8 min-w-0 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-fog sm:text-sm"
          />
          <Button onClick={applyLink} disabled={!linkUrl.trim()} className="h-8">
            Add link
          </Button>
          <button
            type="button"
            onClick={closeLink}
            className="icon-btn"
            aria-label="Cancel link"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex items-center gap-0.5 p-1.5">
        {onFiles && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              onChange={(event) => {
                onFiles(Array.from(event.target.files ?? []));
                // Lets the same file be picked again after it was removed.
                event.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={locked}
              onClick={() => fileInputRef.current?.click()}
              className="icon-btn"
              title="Attach files"
              aria-label="Attach files"
            >
              <Paperclip className="h-[1.125rem] w-[1.125rem]" />
            </button>
          </>
        )}
        <button
          type="button"
          disabled={locked}
          onClick={() => setToolbar((shown) => !shown)}
          aria-pressed={toolbar}
          className="icon-btn"
          title="Formatting"
          aria-label="Formatting"
        >
          <Type className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={locked}
          onClick={startMention}
          className="icon-btn"
          title="Mention someone"
          aria-label="Mention someone"
        >
          <AtSign className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={locked}
          onClick={() => setLink(quillRef.current?.getSelection(true) ?? null)}
          className="icon-btn"
          title="Add a link"
          aria-label="Add a link"
        >
          <Link2 className="h-4 w-4" />
        </button>

        <div className="ml-auto flex items-center gap-2">
          {length > MAX_MESSAGE_LENGTH * 0.8 && (
            <span className="text-xs text-fog">
              {(MAX_MESSAGE_LENGTH - length).toLocaleString()} left
            </span>
          )}
          {variant === "update" ? (
            <>
              <Button variant="ghost" onClick={onCancel} className="h-8">
                Cancel
              </Button>
              <Button onClick={submit} disabled={!canSend} className="h-8">
                Save
              </Button>
            </>
          ) : (
            (busyAction ?? (
              <button
                type="button"
                onClick={submit}
                disabled={!canSend}
                aria-label="Send message"
                title="Send message"
                className="inline-flex h-10 w-11 items-center justify-center rounded-md bg-brand text-brand-ink transition-colors duration-150 hover:bg-brand-hover disabled:bg-wash disabled:text-fog/60 sm:h-8 sm:w-10"
              >
                <SendHorizontal className="h-4 w-4" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Editor;
