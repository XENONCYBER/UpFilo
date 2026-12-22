import { FunctionReturnType } from "convex/server";
import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

// Stable identities, so effects depending on `data` do not loop.
const NO_MESSAGES: FunctionReturnType<typeof api.messages.searchMessages> = [];
const NO_WORKSPACE_MESSAGES: FunctionReturnType<typeof api.messages.searchWorkspaceMessages> = [];
const NO_FILES: FunctionReturnType<typeof api.messages.searchWorkspaceFiles> = [];

interface UseSearchMessagesProps {
  channelId?: Id<"channels"> | null;
  searchQuery: string;
  limit?: number;
}

export const useSearchMessages = ({ channelId, searchQuery, limit }: UseSearchMessagesProps) => {
  const data = useQuery(
    api.messages.searchMessages, 
    channelId && searchQuery.trim() ? { channelId, searchQuery, limit } : "skip"
  );
  // A skipped query is not loading.
  const isLoading = !!channelId && !!searchQuery.trim() && data === undefined;

  return { data: data ?? NO_MESSAGES, isLoading };
};

interface UseSearchWorkspaceMessagesProps {
  workspaceId?: Id<"workspaces"> | null;
  searchQuery: string;
  limit?: number;
  excludeChannelIds?: Id<"channels">[];
}

export const useSearchWorkspaceMessages = ({ workspaceId, searchQuery, limit, excludeChannelIds }: UseSearchWorkspaceMessagesProps) => {
  const data = useQuery(
    api.messages.searchWorkspaceMessages, 
    workspaceId && searchQuery.trim() ? { workspaceId, searchQuery, limit, excludeChannelIds } : "skip"
  );
  // A skipped query is not loading.
  const isLoading = !!workspaceId && !!searchQuery.trim() && data === undefined;

  return { data: data ?? NO_WORKSPACE_MESSAGES, isLoading };
};

interface UseSearchWorkspaceFilesProps {
  workspaceId?: Id<"workspaces"> | null;
  searchQuery: string;
  fileType?: "all" | "images" | "videos" | "audio" | "documents";
  limit?: number;
  excludeChannelIds?: Id<"channels">[];
}

export const useSearchWorkspaceFiles = ({ workspaceId, searchQuery, fileType = "all", limit, excludeChannelIds }: UseSearchWorkspaceFilesProps) => {
  const data = useQuery(
    api.messages.searchWorkspaceFiles, 
    workspaceId && searchQuery.trim() ? { workspaceId, searchQuery, fileType, limit, excludeChannelIds } : "skip"
  );
  // A skipped query is not loading.
  const isLoading = !!workspaceId && !!searchQuery.trim() && data === undefined;

  return { data: data ?? NO_FILES, isLoading };
};
