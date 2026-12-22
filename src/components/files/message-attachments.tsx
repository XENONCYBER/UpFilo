"use client";

import { useState } from "react";
import { Download, Play } from "lucide-react";

import { FileGlyph } from "./file-glyph";
import { downloadUrl, FileViewer, ViewableFile } from "./file-viewer";
import { formatFileSize, getFileKind } from "@/lib/upload";
import { cn } from "@/lib/utils";

function MediaTile({
  file,
  kind,
  solo,
  onOpen,
}: {
  file: ViewableFile;
  kind: "image" | "video";
  solo: boolean;
  onOpen: () => void;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return <FileRow file={file} onOpen={onOpen} />;

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open ${file.name}`}
      className={cn(
        "group/tile relative overflow-hidden rounded-lg bg-wash ring-1 ring-inset ring-ink/10",
        solo ? "max-w-[min(26rem,100%)]" : "h-36 w-36 sm:h-40 sm:w-40"
      )}
    >
      {kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={file.url}
          alt={file.name}
          loading="lazy"
          onError={() => setFailed(true)}
          className={cn(
            "transition-opacity group-hover/tile:opacity-90",
            solo
              ? "max-h-80 min-h-24 min-w-24 object-contain"
              : "h-full w-full object-cover"
          )}
        />
      ) : (
        <>
          <video
            src={`${file.url}#t=0.1`}
            preload="metadata"
            muted
            playsInline
            onError={() => setFailed(true)}
            className={cn(
              "bg-black",
              solo ? "max-h-80 min-h-40 w-full" : "h-full w-full object-cover"
            )}
          />
          <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/65 text-white transition-transform group-hover/tile:scale-105">
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </span>
        </>
      )}
    </button>
  );
}

function FileRow({ file, onOpen }: { file: ViewableFile; onOpen: () => void }) {
  return (
    <div className="flex min-w-0 items-center rounded-lg border border-line bg-paper transition-colors hover:border-fog/45">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2.5 pl-3 text-left"
      >
        <FileGlyph name={file.name} type={file.type} size={38} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">
            {file.name}
          </span>
          {file.size ? (
            <span className="block text-meta text-fog">
              {formatFileSize(file.size)}
            </span>
          ) : null}
        </span>
      </button>
      <a
        href={downloadUrl(file.url)}
        download={file.name}
        className="icon-btn mx-2"
        aria-label={`Download ${file.name}`}
      >
        <Download className="h-4 w-4" />
      </a>
    </div>
  );
}

export function MessageAttachments({ files }: { files: ViewableFile[] }) {
  const [open, setOpen] = useState<ViewableFile | null>(null);
  const withKind = files.map((file) => ({
    file,
    kind: getFileKind(file.type, file.name),
  }));
  const media = withKind.filter(
    ({ kind }) => kind === "image" || kind === "video"
  );
  const audio = withKind.filter(({ kind }) => kind === "audio");
  const rest = withKind.filter(
    ({ kind }) => !["image", "video", "audio"].includes(kind)
  );

  return (
    <div className="mt-1.5 space-y-2">
      {media.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {media.map(({ file, kind }, i) => (
            <MediaTile
              key={`${file.url}-${i}`}
              file={file}
              kind={kind as "image" | "video"}
              solo={media.length === 1}
              onOpen={() => setOpen(file)}
            />
          ))}
        </div>
      )}
      {audio.map(({ file }, i) => (
        <div
          key={`${file.url}-${i}`}
          className="w-full max-w-[26rem] rounded-lg border border-line p-3"
        >
          <div className="mb-2.5 flex min-w-0 items-center gap-3">
            <FileGlyph name={file.name} type={file.type} size={32} />
            <p className="truncate text-sm font-semibold">{file.name}</p>
          </div>
          <audio
            src={file.url}
            controls
            preload="metadata"
            className="h-9 w-full"
          />
        </div>
      ))}
      {rest.length > 0 && (
        <div className="grid max-w-[44.5rem] grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-2">
          {rest.map(({ file }, i) => (
            <FileRow
              key={`${file.url}-${i}`}
              file={file}
              onOpen={() => setOpen(file)}
            />
          ))}
        </div>
      )}
      <FileViewer file={open} onClose={() => setOpen(null)} />
    </div>
  );
}
