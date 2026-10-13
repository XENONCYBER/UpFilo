"use client";

import { Search, Menu, PanelLeftClose, PanelLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";
import { LogoIcon } from "./logo";

interface WorkspaceHeaderProps {
  workspaceName?: string;
  onMenuToggle?: () => void;
  onSearch?: (query: string) => void;
  onSidebarCollapse?: () => void;
  isSidebarCollapsed?: boolean;
  className?: string;
}

export function WorkspaceHeader({
  workspaceName = "UpFilo",
  onMenuToggle,
  onSearch,
  onSidebarCollapse,
  isSidebarCollapsed = false,
  className,
}: WorkspaceHeaderProps) {
  return (
    <header
      className={cn(
        "z-50 flex h-14 w-full flex-shrink-0 items-center justify-between border-b border-line bg-paper px-3 md:relative fixed top-0 left-0 right-0",
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <button
          className="rounded-lg p-2 text-fog hover:bg-wash hover:text-ink md:hidden"
          onClick={onMenuToggle}
          aria-label="Open sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>
        <button
          className="hidden rounded-lg p-2 text-fog hover:bg-wash hover:text-ink md:block"
          onClick={onSidebarCollapse}
          title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isSidebarCollapsed ? (
            <PanelLeft className="h-5 w-5" />
          ) : (
            <PanelLeftClose className="h-5 w-5" />
          )}
        </button>
        <div className="flex min-w-0 items-center gap-2 px-1">
          <LogoIcon size={22} />
          <span className="truncate font-display text-[15px] font-semibold tracking-tight">
            {workspaceName}
          </span>
        </div>
      </div>

      <div className="mx-4 hidden max-w-md flex-1 md:block">
        <button
          onClick={() => onSearch?.("")}
          className="flex h-9 w-full items-center gap-2 rounded-[10px] border border-line bg-wash px-3 text-sm text-fog hover:border-brand/40 hover:text-ink"
        >
          <Search className="h-4 w-4" />
          <span>Search messages and files</span>
          <kbd className="ml-auto rounded border border-line bg-paper px-1.5 py-0.5 text-xs text-fog">
            Ctrl K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          className="rounded-lg p-2 text-fog hover:bg-wash hover:text-ink md:hidden"
          onClick={() => onSearch?.("")}
          aria-label="Search"
        >
          <Search className="h-5 w-5" />
        </button>
        <ThemeToggle />
      </div>
    </header>
  );
}
