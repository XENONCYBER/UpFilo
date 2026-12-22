"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

import { FileGlyph } from "./file-glyph";
import { buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatFileSize, getFileKind } from "@/lib/upload";
import { cn } from "@/lib/utils";

export interface ViewableFile {
  name: string;
  url: string;
  type?: string;
  size?: number;
}

const TEXT_PREVIEW_LIMIT = 200_000;

export const downloadUrl = (url: string) =>
  `${url}${url.includes("?") ? "&" : "?"}download=1`;

function TextPreview({ url }: { url: string }) {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(url, {
      signal: controller.signal,
      headers: { Range: `bytes=0-${TEXT_PREVIEW_LIMIT - 1}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.text();
      })
      .then(setText)
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => controller.abort();
  }, [url]);

  if (failed) {
    return (
      <p className="p-6 text-sm text-fog">
        The preview did not load. Download the file to open it.
      </p>
    );
  }
  if (text === null) {
    return (
      <div className="space-y-2.5 p-5">
        <div className="skeleton h-3.5 w-3/4" />
        <div className="skeleton h-3.5 w-1/2" />
        <div className="skeleton h-3.5 w-2/3" />
      </div>
    );
  }
  return (
    <pre className="whitespace-pre-wrap break-words p-4 font-mono text-[0.8125rem] leading-relaxed">
      {text}
    </pre>
  );
}

const returnFocus = (frame: HTMLElement) =>
  frame.closest<HTMLElement>("[role=dialog]")?.focus();

/** Preview for any shared file. Opens over the page, never a new tab. */
export function FileViewer({
  file,
  onClose,
}: {
  file: ViewableFile | null;
  onClose: () => void;
}) {
  const [mediaFailed, setMediaFailed] = useState(false);
  const url = file?.url;

  useEffect(() => setMediaFailed(false), [url]);

  const kind = file ? getFileKind(file.type, file.name) : "file";
  const canPreview =
    !mediaFailed &&
    ["image", "video", "audio", "pdf", "text", "code"].includes(kind);

  return (
    <Dialog open={file !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-w-4xl flex-col gap-4 sm:p-5">
        {file && (
          <>
            <div className="flex min-w-0 items-center gap-3 pr-10">
              <FileGlyph name={file.name} type={file.type} size={36} />
              <div className="min-w-0 flex-1">
                <DialogTitle className="truncate pr-0 text-[0.9375rem]">
                  {file.name}
                </DialogTitle>
                <DialogDescription className="mt-0 text-meta">
                  {file.size ? formatFileSize(file.size) : "Shared file"}
                </DialogDescription>
              </div>
              <a
                href={downloadUrl(file.url)}
                download={file.name}
                className={cn(buttonVariants({ variant: "outline" }), "px-3")}
              >
                <Download />
                <span className="max-sm:sr-only">Download</span>
              </a>
            </div>

            <div className="min-h-0 overflow-auto rounded-lg bg-wash">
              {!canPreview ? (
                <div className="flex flex-col items-center px-6 py-14 text-center">
                  <FileGlyph name={file.name} type={file.type} size={72} />
                  <p className="mt-5 max-w-[36ch] text-sm text-fog">
                    This file can&apos;t be previewed here. Download it to open
                    it on your device.
                  </p>
                </div>
              ) : kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={file.url}
                  alt={file.name}
                  onError={() => setMediaFailed(true)}
                  className="mx-auto max-h-[72dvh] object-contain"
                />
              ) : kind === "video" ? (
                <video
                  src={file.url}
                  controls
                  autoPlay
                  playsInline
                  onError={() => setMediaFailed(true)}
                  className="mx-auto max-h-[72dvh] w-full bg-black"
                />
              ) : kind === "audio" ? (
                <div className="px-5 py-10">
                  <audio
                    src={file.url}
                    controls
                    autoPlay
                    onError={() => setMediaFailed(true)}
                    className="w-full"
                  />
                </div>
              ) : kind === "pdf" ? (
                <iframe
                  src={file.url}
                  title={file.name}
                  // The browser's PDF viewer grabs focus while it loads, and
                  // Escape would then no longer close this dialog.
                  onFocus={(event) => returnFocus(event.currentTarget)}
                  onLoad={(event) => returnFocus(event.currentTarget)}
                  className="h-[72dvh] w-full bg-white"
                />
              ) : (
                <div className="max-h-[72dvh] overflow-auto">
                  <TextPreview key={file.url} url={file.url} />
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
