"use client";

import { useMemo, useState } from "react";
import {
  Download,
  LayoutGrid,
  List,
  MessageSquareText,
  Play,
  Search,
} from "lucide-react";

import { FileGlyph } from "./files/file-glyph";
import { downloadUrl, ViewableFile } from "./files/file-viewer";
import { Highlight } from "./highlight";
import { PanelHeader } from "./panel-header";
import { Input } from "@/components/ui/input";
import {
  useGetWorkspaceMedia,
  useGetWorkspaceMediaStats,
} from "@/features/messages/api/use-get-workspace-media";
import { channelIdList } from "@/lib/channels";
import { formatRelativeDate } from "@/lib/format";
import { formatFileSize, getFileKind } from "@/lib/upload";
import { cn } from "@/lib/utils";
import { Id } from "../../convex/_generated/dataModel";

const filters = [
  { id: "all", label: "All" },
  { id: "images", label: "Images" },
  { id: "videos", label: "Videos" },
  { id: "audio", label: "Audio" },
  { id: "documents", label: "Documents" },
] as const;

type Filter = (typeof filters)[number]["id"];

interface SharedFile extends ViewableFile {
  id: string;
  messageId: string;
  channelId: string;
  uploadedBy: string;
  uploadedAt: number;
}

const categoryOf = (file: SharedFile): Exclude<Filter, "all"> => {
  const kind = getFileKind(file.type, file.name);
  if (kind === "image") return "images";
  if (kind === "video") return "videos";
  return kind === "audio" ? "audio" : "documents";
};

interface MediaGalleryProps {
  workspaceId: Id<"workspaces">;
  hiddenChannelIds: Set<string>;
  onOpenFile: (file: ViewableFile) => void;
  onOpenMessage: (messageId: string, channelId: string) => void;
}

function Preview({ file }: { file: SharedFile }) {
  const [failed, setFailed] = useState(false);
  const kind = getFileKind(file.type, file.name);

  if (!failed && kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={file.url}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    );
  }
  if (!failed && kind === "video") {
    return (
      <>
        <video
          src={`${file.url}#t=0.1`}
          preload="metadata"
          muted
          playsInline
          onError={() => setFailed(true)}
          className="h-full w-full bg-black object-cover"
        />
        <span className="absolute flex h-10 w-10 items-center justify-center rounded-full bg-black/65 text-white">
          <Play className="ml-0.5 h-4 w-4 fill-current" />
        </span>
      </>
    );
  }
  return <FileGlyph name={file.name} type={file.type} size={68} />;
}

export function MediaGallery({
  workspaceId,
  hiddenChannelIds,
  onOpenFile,
  onOpenMessage,
}: MediaGalleryProps) {
  const [view, setView] = useState<"grid" | "list">("grid");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const excludeChannelIds = channelIdList(hiddenChannelIds);
  // Counts come from the whole workspace. The list for one tab must not be
  // cut off by newer files of another kind: the newest 500 images used to
  // hide every older document.
  const stats = useGetWorkspaceMediaStats({ workspaceId, excludeChannelIds });
  const result = useGetWorkspaceMedia({
    workspaceId,
    mediaType: filter,
    limit: 500,
    excludeChannelIds,
  }) as
    | SharedFile[]
    | undefined;

  const all = useMemo(
    () => result?.filter((file) => !hiddenChannelIds.has(file.channelId)),
    [result, hiddenChannelIds]
  );
  const count = (id: Filter) =>
    stats ? stats[id === "all" ? "total" : id] : 0;

  const needle = query.trim().toLowerCase();
  const files = (all ?? []).filter(
    (file) =>
      (filter === "all" || categoryOf(file) === filter) &&
      (!needle ||
        file.name.toLowerCase().includes(needle) ||
        file.uploadedBy.toLowerCase().includes(needle))
  );
  const totalSize = stats?.totalSize ?? 0;
  const totalCount = stats?.total;

  return (
    <div className="flex h-full flex-col">
      <PanelHeader
        title="Files"
        subtitle={
          totalCount
            ? `${totalCount} shared, ${formatFileSize(totalSize)}`
            : undefined
        }
      >
        <button
          type="button"
          onClick={() => setView("grid")}
          aria-pressed={view === "grid"}
          className="icon-btn"
          aria-label="Show as grid"
          title="Show as grid"
        >
          <LayoutGrid className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setView("list")}
          aria-pressed={view === "list"}
          className="icon-btn"
          aria-label="Show as list"
          title="Show as list"
        >
          <List className="h-4 w-4" />
        </button>
      </PanelHeader>

      <div className="flex shrink-0 flex-col gap-3 px-4 pt-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          {filters.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              aria-pressed={filter === id}
              className={cn(
                "h-9 shrink-0 rounded-md px-3 text-sm font-semibold transition-colors sm:h-8",
                filter === id
                  ? "bg-brand-soft text-brand-deep"
                  : "text-fog hover:bg-wash hover:text-ink"
              )}
            >
              {label}
              {stats && (
                <span className="ml-1.5 font-medium">
                  {count(id)}
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="relative lg:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fog" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="File or person"
            aria-label="Filter files"
            className="pl-9 sm:h-9"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-4">
        {all === undefined ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="space-y-2.5">
                <div className="skeleton aspect-[4/3] rounded-lg" />
                <div className="skeleton h-3.5 w-3/4" />
              </div>
            ))}
          </div>
        ) : files.length === 0 ? (
          <p className="max-w-[46ch] py-3 text-body text-fog">
            {needle
              ? `No files match “${query.trim()}”.`
              : filter !== "all" && stats?.[filter] === 0
                ? `No ${filter} have been shared yet.`
                : "No files yet. Anything attached to a message in a channel is collected here."}
          </p>
        ) : view === "grid" ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
            {files.map((file) => (
              <li key={file.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onOpenFile(file)}
                  className="group block w-full rounded-lg text-left"
                >
                  <span className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg bg-wash ring-1 ring-inset ring-ink/[0.07] transition-colors group-hover:bg-brand-soft">
                    <Preview file={file} />
                  </span>
                  <span className="mt-2 block truncate text-sm font-semibold">
                    <Highlight text={file.name} query={query} />
                  </span>
                  <span className="block truncate text-meta text-fog">
                    <Highlight text={file.uploadedBy} query={query} />,{" "}
                    {formatRelativeDate(file.uploadedAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="divide-y divide-line">
            {files.map((file) => (
              <li
                key={file.id}
                className="flex items-center gap-1 py-1 [&_.icon-btn]:hover:bg-ink/[0.07]"
              >
                <button
                  type="button"
                  onClick={() => onOpenFile(file)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-md p-2 text-left hover:bg-wash"
                >
                  <FileGlyph name={file.name} type={file.type} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      <Highlight text={file.name} query={query} />
                    </span>
                    <span className="block truncate text-meta text-fog md:hidden">
                      {formatFileSize(file.size ?? 0)}, {file.uploadedBy}
                    </span>
                  </span>
                  <span className="hidden w-36 truncate text-meta text-fog md:block">
                    <Highlight text={file.uploadedBy} query={query} />
                  </span>
                  <span className="hidden w-20 text-right text-meta text-fog md:block">
                    {formatFileSize(file.size ?? 0)}
                  </span>
                  <span className="hidden w-28 text-right text-meta text-fog md:block">
                    {formatRelativeDate(file.uploadedAt)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenMessage(file.messageId, file.channelId)}
                  className="icon-btn"
                  aria-label={`Show ${file.name} in its channel`}
                  title="Show in channel"
                >
                  <MessageSquareText className="h-4 w-4" />
                </button>
                <a
                  href={downloadUrl(file.url)}
                  download={file.name}
                  className="icon-btn"
                  aria-label={`Download ${file.name}`}
                  title="Download"
                >
                  <Download className="h-4 w-4" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
