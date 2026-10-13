import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

interface UseGetMessagesProps {
  channelId?: Id<"channels"> | null;
  limit?: number;
  before?: number;
}

export const useGetMessages = ({ channelId, limit, before }: UseGetMessagesProps) => {
  const data = useQuery(
    api.messages.getMessages,
    channelId ? { channelId, limit, before } : "skip"
  );
  const isLoading = data === undefined;

  return { data, isLoading };
};
