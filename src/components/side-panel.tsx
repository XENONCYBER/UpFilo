"use client";

import { ReactNode, useEffect } from "react";
import { X } from "lucide-react";

/** Column beside the messages on wide screens, full cover on narrow ones. */
export function SidePanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <aside
      aria-label={title}
      className="absolute inset-0 z-20 flex animate-fade-in flex-col bg-paper lg:static lg:w-80 lg:shrink-0 lg:border-l lg:border-line"
    >
      <div className="flex h-12 shrink-0 items-center justify-between pl-4 pr-2">
        <h2 className="text-sm font-bold">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          className="icon-btn"
          aria-label={`Close ${title.toLowerCase()}`}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {children}
    </aside>
  );
}
