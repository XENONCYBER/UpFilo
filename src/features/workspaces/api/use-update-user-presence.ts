import { useMutation } from "convex/react";
import { useCallback, useMemo } from "react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

interface UseUpdateUserPresenceProps {
  userName: string;
  workspaceId: Id<"workspaces">;
  status: "online" | "offline" | "away";
  currentChannel?: Id<"channels">;
}

export const useUpdateUserPresence = () => {
  const mutation = useMutation(api.workspaces.updateUserPresence);
  
  const updatePresence = useCallback(
    ({ userName, workspaceId, status, currentChannel }: UseUpdateUserPresenceProps) =>
      mutation({ userName, workspaceId, status, currentChannel }),
    [mutation]
  );

  return useMemo(() => ({ updatePresence }), [updatePresence]);
};
