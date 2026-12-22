import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

export function useGetWorkspaceMedia({
  workspaceId,
  mediaType = "all",
  limit,
  excludeChannelIds,
}: {
  workspaceId: Id<"workspaces"> | null;
  mediaType?: "all" | "images" | "videos" | "audio" | "documents";
  limit?: number;
  excludeChannelIds?: Id<"channels">[];
}) {
  return useQuery(
    api.messages.getWorkspaceMedia,
    workspaceId
      ? {
          workspaceId,
          mediaType,
          limit,
          excludeChannelIds,
        }
      : "skip"
  );
}

export function useGetWorkspaceMediaStats({
  workspaceId,
  excludeChannelIds,
}: {
  workspaceId: Id<"workspaces"> | null;
  excludeChannelIds?: Id<"channels">[];
}) {
  return useQuery(
    api.messages.getWorkspaceMediaStats,
    workspaceId
      ? {
          workspaceId,
          excludeChannelIds,
        }
      : "skip"
  );
}
