"use client";

import {
  Search,
  Grid3x3,
  List,
  FileText,
  Image,
  Video,
  Music,
  File,
  ExternalLink,
} from "lucide-react";
import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import {
  useGetWorkspaceMedia,
  useGetWorkspaceMediaStats,
} from "@/features/messages/api/use-get-workspace-media";
import { useConvexWorkspaceId } from "@/hooks/use-convex-workspace-id";
import { formatFileSize } from "@/lib/upload";

interface MediaGalleryProps {
  className?: string;
}

export function MediaGallery({ className }: MediaGalleryProps) {
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [filter, setFilter] = useState<
    "all" | "images" | "videos" | "audio" | "documents"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");

  const workspaceId = useConvexWorkspaceId();

  const mediaFiles =
    useGetWorkspaceMedia({
      workspaceId: workspaceId || null,
      mediaType: filter,
      limit: 100,
    }) || [];

  const mediaStats = useGetWorkspaceMediaStats({
    workspaceId: workspaceId || null,
  });

  const isLoadingMedia = !mediaFiles;

  const filteredMedia = useMemo(() => {
    if (!searchQuery.trim()) return mediaFiles;
    return mediaFiles.filter(
      (item: any) =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.uploadedBy.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [mediaFiles, searchQuery]);

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInMs = now.getTime() - date.getTime();
    const diffInHours = diffInMs / (1000 * 60 * 60);
    const diffInDays = diffInHours / 24;

    if (diffInHours < 1) {
      return "Just now";
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)}h ago`;
    } else if (diffInDays < 7) {
      return `${Math.floor(diffInDays)}d ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  const getFileIcon = (type: string, category: string) => {
    const cls = "h-4 w-4 text-fog";
    switch (category) {
      case "images":
        return <Image className={cls} />;
      case "videos":
        return <Video className={cls} />;
      case "audio":
        return <Music className={cls} />;
      case "documents":
        return <FileText className={cls} />;
      default:
        return <File className={cls} />;
    }
  };

  const openFile = (url: string) => {
    window.open(url, "_blank");
  };

  if (isLoadingMedia) {
    return (
      <div className={cn("flex h-full min-h-0 flex-col bg-paper p-3 text-ink sm:p-6", className)}>
        <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-48 animate-pulse rounded-[12px] bg-wash" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col bg-paper p-3 text-ink sm:p-6", className)}>
      <div className="mb-5 flex-shrink-0 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">
              Media gallery
            </h2>
            {mediaStats && (
              <p className="mt-0.5 text-sm text-fog">
                {mediaStats.total} files, {formatFileSize(mediaStats.totalSize)}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1 rounded-[10px] border border-line bg-wash p-1">
            <button
              onClick={() => setViewMode("grid")}
              className={cn(
                "rounded-lg p-2",
                viewMode === "grid"
                  ? "bg-paper text-ink shadow-card"
                  : "text-fog hover:text-ink"
              )}
              title="Grid view"
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
            >
              <Grid3x3 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={cn(
                "rounded-lg p-2",
                viewMode === "list"
                  ? "bg-paper text-ink shadow-card"
                  : "text-fog hover:text-ink"
              )}
              title="List view"
              aria-label="List view"
              aria-pressed={viewMode === "list"}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fog" />
            <input
              placeholder="Search by file or person"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-[10px] border border-line bg-paper py-2.5 pl-10 pr-4 text-sm text-ink outline-none placeholder:text-fog focus:border-brand"
            />
          </div>

          <div className="flex min-w-0 gap-1 overflow-x-auto rounded-[10px] border border-line bg-wash p-1 custom-scrollbar">
            {[
              { id: "all", label: "All", count: mediaStats?.total },
              { id: "images", label: "Images", count: mediaStats?.images },
              { id: "videos", label: "Videos", count: mediaStats?.videos },
              { id: "audio", label: "Audio", count: mediaStats?.audio },
              { id: "documents", label: "Docs", count: mediaStats?.documents },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id as any)}
                className={cn(
                  "whitespace-nowrap rounded-lg px-3 py-1.5 text-sm",
                  filter === tab.id
                    ? "bg-paper font-medium text-ink shadow-card"
                    : "text-fog hover:text-ink"
                )}
                aria-pressed={filter === tab.id}
              >
                {tab.label}{" "}
                <span className="ml-1 text-xs text-fog">{tab.count || 0}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar">
        {filteredMedia.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-wash">
              <File className="h-6 w-6 text-fog" />
            </div>
            <h3 className="mt-4 font-semibold">No files found</h3>
            <p className="mt-1 max-w-sm text-sm leading-relaxed text-fog">
              {searchQuery
                ? "Nothing matches that search. Try a different name."
                : "Files shared in channels will show up here."}
            </p>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-3 pb-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredMedia.map((item: any) => (
              <button
                key={item.id}
                className="group overflow-hidden rounded-[12px] border border-line bg-paper text-left hover:border-brand/40"
                onClick={() => openFile(item.url)}
              >
                <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-wash">
                  {item.category === "images" ? (
                    <img
                      src={item.url}
                      alt={item.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.style.display = "none";
                        target.nextElementSibling?.classList.remove("hidden");
                      }}
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5">
                      {getFileIcon(item.type, item.category)}
                      <span className="text-xs text-fog">{item.category}</span>
                    </div>
                  )}
                  <div className="hidden flex-col items-center gap-1.5">
                    {getFileIcon(item.type, item.category)}
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 group-hover:opacity-100">
                    <ExternalLink className="h-5 w-5 text-white" />
                  </div>
                </div>
                <div className="space-y-0.5 p-3">
                  <span className="block truncate text-sm font-medium">
                    {item.name}
                  </span>
                  <span className="block text-[13px] text-fog">
                    {formatFileSize(item.size || 0)}, {item.uploadedBy},{" "}
                    {formatDate(item.uploadedAt)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <ul className="space-y-1.5 overflow-hidden rounded-[12px] border border-line pb-1 pt-1">
            {filteredMedia.map((item: any) => (
              <li key={item.id}>
                <button
                  className="group flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-wash"
                  onClick={() => openFile(item.url)}
                >
                  <div className="relative flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-wash">
                    {item.category === "images" ? (
                      <img
                        src={item.url}
                        alt=""
                        className="h-full w-full object-cover"
                        loading="lazy"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.style.display = "none";
                          target.nextElementSibling?.classList.remove("hidden");
                        }}
                      />
                    ) : (
                      getFileIcon(item.type, item.category)
                    )}
                    <div className="hidden">
                      {getFileIcon(item.type, item.category)}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {item.name}
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-fog">
                      {formatFileSize(item.size || 0)}, {item.uploadedBy},{" "}
                      {formatDate(item.uploadedAt)}
                    </span>
                  </div>
                  <ExternalLink className="h-4 w-4 shrink-0 text-fog opacity-0 group-hover:opacity-100" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
