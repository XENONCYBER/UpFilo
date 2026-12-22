import { useQuery } from "convex/react";
import { useState } from "react";
import { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

interface UseGetMessagesProps {
  channelId?: Id<"channels"> | null;
  limit?: number;
  before?: number;
}

export const useGetMessages = ({ channelId, limit, before }: UseGetMessagesProps) => {
  const result = useQuery(
    api.messages.getMessages,
    channelId ? { channelId, limit, before } : "skip"
  );

  // While a different limit loads, keep showing what this channel already had.
  const key = channelId ? `${channelId}|${before ?? ""}` : null;
  const [previous, setPrevious] = useState<{
    key: string;
    data: FunctionReturnType<typeof api.messages.getMessages>;
  } | null>(null);
  if (key && result !== undefined && result !== previous?.data) {
    setPrevious({ key, data: result });
  }

  const data = result ?? (previous?.key === key ? previous?.data : undefined);
  const isLoading = data === undefined;
  const isLoadingMore = result === undefined && data !== undefined;

  return { data, isLoading, isLoadingMore };
};
