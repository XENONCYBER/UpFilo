import { useMutation } from "convex/react";
import { useCallback, useMemo } from "react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

export const useCleanupInactiveUsers = () => {
  const mutation = useMutation(api.workspaces.cleanupInactiveUsers);

  const cleanupInactiveUsers = useCallback(
    (workspaceId: Id<"workspaces">, inactivityThreshold?: number) =>
      mutation({ workspaceId, inactivityThreshold }),
    [mutation]
  );

  return useMemo(() => ({ cleanupInactiveUsers }), [cleanupInactiveUsers]);
};
