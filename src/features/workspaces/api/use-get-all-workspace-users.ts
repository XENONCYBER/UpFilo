import { useQuery } from "convex/react";
import { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

interface UseGetAllWorkspaceUsersProps {
  workspaceId?: Id<"workspaces">;
}

// Stable identity while loading, so effects depending on `data` do not loop.
const EMPTY: FunctionReturnType<typeof api.workspaces.getAllWorkspaceUsers> = [];

export const useGetAllWorkspaceUsers = ({ workspaceId }: UseGetAllWorkspaceUsersProps) => {
  const data = useQuery(
    api.workspaces.getAllWorkspaceUsers,
    workspaceId ? { workspaceId } : "skip"
  );
  const isLoading = data === undefined;

  return { data: data ?? EMPTY, isLoading };
};
