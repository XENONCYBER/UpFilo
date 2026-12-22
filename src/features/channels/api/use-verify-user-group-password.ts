import { useMutation } from "convex/react";
import { useCallback } from "react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

export function useVerifyUserGroupPassword() {
  const mutation = useMutation(api.channelGroups.verifyUserGroupPassword);
  return useCallback(
    (groupId: Id<"channelGroups">, password: string) => mutation({ groupId, password }),
    [mutation]
  );
}
