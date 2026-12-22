"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

interface UserSessionContextType {
  userName: string | null;
  /** Restores the name saved for a workspace. False when there is none. */
  loadUserName: (workspaceId: string) => boolean;
  saveUserName: (workspaceId: string, name: string) => void;
  clearUserName: (workspaceId: string, options?: { keepShown?: boolean }) => void;
}

const UserSessionContext = createContext<UserSessionContextType | undefined>(
  undefined
);

const storageKey = (workspaceId: string) => `upfilo-user-name-${workspaceId}`;

export function UserSessionProvider({ children }: { children: ReactNode }) {
  const [userName, setUserName] = useState<string | null>(null);

  const loadUserName = useCallback((workspaceId: string) => {
    let saved: string | null = null;
    try {
      saved = sessionStorage.getItem(storageKey(workspaceId));
    } catch {
      // Storage blocked: ask for a name again.
    }
    setUserName(saved);
    return Boolean(saved);
  }, []);

  const saveUserName = useCallback((workspaceId: string, name: string) => {
    setUserName(name);
    try {
      sessionStorage.setItem(storageKey(workspaceId), name);
    } catch {
      // The name still works until this tab closes.
    }
  }, []);

  const clearUserName = useCallback((workspaceId: string, options?: { keepShown?: boolean }) => {
    // Leaving still has this page on screen. Clearing the shown name here
    // mounts the non-dismissible join dialog until the next route paints.
    if (!options?.keepShown) setUserName(null);
    try {
      sessionStorage.removeItem(storageKey(workspaceId));
    } catch {
      // Nothing was stored.
    }
  }, []);

  const value = useMemo(
    () => ({ userName, loadUserName, saveUserName, clearUserName }),
    [userName, loadUserName, saveUserName, clearUserName]
  );

  return (
    <UserSessionContext.Provider value={value}>
      {children}
    </UserSessionContext.Provider>
  );
}

export function useUserSession() {
  const context = useContext(UserSessionContext);
  if (context === undefined) {
    throw new Error("useUserSession must be used within a UserSessionProvider");
  }
  return context;
}
