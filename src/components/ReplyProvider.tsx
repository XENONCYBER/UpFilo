"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { Id } from "../../convex/_generated/dataModel";

interface ReplyTarget {
  _id: Id<"messages">;
  content: string;
  userName: string;
}

interface ReplyContextType {
  replyingTo: ReplyTarget | null;
  setReplyingTo: (message: ReplyTarget | null) => void;
  clearReply: () => void;
}

const ReplyContext = createContext<ReplyContextType | undefined>(undefined);

export function ReplyProvider({ children }: { children: ReactNode }) {
  const [replyingTo, setReplyingTo] = useState<ReplyTarget | null>(null);
  const clearReply = useCallback(() => setReplyingTo(null), []);
  const value = useMemo(
    () => ({ replyingTo, setReplyingTo, clearReply }),
    [replyingTo, clearReply]
  );

  return (
    <ReplyContext.Provider value={value}>{children}</ReplyContext.Provider>
  );
}

export function useReply() {
  const context = useContext(ReplyContext);
  if (context === undefined) {
    throw new Error("useReply must be used within a ReplyProvider");
  }
  return context;
}
