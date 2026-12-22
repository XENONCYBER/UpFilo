"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Check, X } from "lucide-react";

import { FileGlyph } from "@/components/files/file-glyph";
import { formatFileSize, UploadProgress } from "@/lib/upload";
import { cn } from "@/lib/utils";

function Thumbnail({ file }: { file: File }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const isImage = file.type.startsWith("image/");

  useEffect(() => {
    if (!isImage) return;
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file, isImage]);

  if (!isImage || failed) {
    return <FileGlyph name={file.name} type={file.type} size={40} />;
  }
  return (
    <span className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-ink/[0.07]">
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      )}
    </span>
  );
}

interface AttachmentTrayProps {
  files: File[];
  progress: Map<File, UploadProgress>;
  uploading: boolean;
  onRemove: (file: File) => void;
}

/** Files waiting in the composer, with per-file progress and errors. */
export function AttachmentTray({
  files,
  progress,
  uploading,
  onRemove,
}: AttachmentTrayProps) {
  if (files.length === 0) return null;

  return (
    <ul className="flex gap-2 overflow-x-auto px-3 pt-3 sm:max-h-44 sm:flex-wrap sm:overflow-y-auto">
      {files.map((file, index) => {
        const state = progress.get(file);
        const failed = state?.status === "error";
        const done = state?.status === "completed";
        const active = uploading && !failed && !done;

        return (
          <li
            key={`${file.name}-${file.lastModified}-${index}`}
            title={failed ? state.error : file.name}
            className={cn(
              "relative flex w-60 shrink-0 items-center gap-2.5 overflow-hidden rounded-lg p-2 pr-1",
              failed ? "bg-danger-soft" : "bg-wash"
            )}
          >
            <Thumbnail file={file} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-meta font-semibold">{file.name}</p>
              <p
                className={cn(
                  "flex items-center gap-1 text-xs",
                  failed ? "text-danger-deep" : "text-fog"
                )}
              >
                {failed ? (
                  <>
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    <span className="truncate">Not uploaded</span>
                  </>
                ) : done ? (
                  <>
                    <Check className="h-3 w-3 text-online" /> Uploaded
                  </>
                ) : active ? (
                  state?.status === "uploading" ? (
                    state.progress >= 100 ? (
                      "Finishing"
                    ) : (
                      `${state.progress}% of ${formatFileSize(file.size)}`
                    )
                  ) : (
                    "Waiting"
                  )
                ) : (
                  formatFileSize(file.size)
                )}
              </p>
            </div>
            {!uploading && (
              <button
                type="button"
                onClick={() => onRemove(file)}
                aria-label={`Remove ${file.name}`}
                className="icon-btn hover:bg-ink/[0.07]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            {active && (
              <span
                role="progressbar"
                aria-label={`Uploading ${file.name}`}
                aria-valuenow={state?.progress ?? 0}
                className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-brand transition-transform duration-200"
                style={{ transform: `scaleX(${(state?.progress ?? 0) / 100})` }}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
