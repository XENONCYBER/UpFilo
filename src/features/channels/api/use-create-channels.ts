import { toUserError } from "../../shared/api/user-error";
import { useMutation } from "convex/react";

import { api } from "../../../../convex/_generated/api";
import { useCallback, useMemo, useState } from "react";
import { Id } from "../../../../convex/_generated/dataModel";

type RequestType = { 
    name: string; 
    workspaceId: Id<"workspaces">;
    type: "group" | "user";
    subType: "text" | "voice" | "announcement" | "private";
    groupId?: Id<"channelGroups">;
    description?: string;
};

type ResponseType = Id<"channels"> | null;

type Options = {
    onSuccess?: (data: ResponseType) => void;
    onError?: (error: Error) => void;
    onSettled?: () => void;
    throwError?: boolean;
};

export const useCreateChannel = () => {
    const [data, setData] = useState<ResponseType>(null); 
    const [error, setError] = useState<Error | null>(null);
    const [status, setStatus] = useState<"success" | "error" | "settled" | "pending" | null>(null);

    const isPending= useMemo(() => status === "pending", [status]);
    const isSuccess= useMemo(() => status === "success", [status]);
    const isError= useMemo(() => status === "error", [status]);
    const isSettled = useMemo(() => status === "success" || status === "error", [status]);

    const mutation = useMutation(api.channels.create);

    const mutate = useCallback(async(values: RequestType, options?: Options) => {
        try{
            setStatus("pending");
            setData(null);
            setError(null);
            const response = await mutation(values);
            setData(response);
            setStatus("success");
            options?.onSuccess?.(response);
            return response;
        } catch (error) {
            toUserError(error);
            setStatus("error");
            setError(error as Error);
            options?.onError?.(error as Error);
            if (options?.throwError) {
                throw error;
            }
        } finally{
            options?.onSettled?.();
        }
    }, [mutation]);

    return { 
        mutate,
        data,
        error,
        isPending,
        isSuccess,
        isError,
        isSettled,
    };
};