import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";

interface UseGetWorkspaceByCustomIdProps {
    customId?: string;
};

// data: undefined while loading, null when no such workspace exists.
export const useGetWorkspaceByCustomId = ({ customId } : UseGetWorkspaceByCustomIdProps) => {
    const data = useQuery(api.workspaces.getByCustomId, customId ? { customId } : "skip");
    const isLoading = data === undefined;
    const isNotFound = data === null;

    return { data, isLoading, isNotFound };
};
