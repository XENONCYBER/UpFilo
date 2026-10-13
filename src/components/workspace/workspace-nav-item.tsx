"use client";

import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface WorkspaceNavItemProps {
  icon: LucideIcon;
  label: string;
  isActive?: boolean;
  isCollapsed?: boolean;
  onClick?: () => void;
  className?: string;
}

export function WorkspaceNavItem({
  icon: Icon,
  label,
  isActive = false,
  isCollapsed = false,
  onClick,
  className,
}: WorkspaceNavItemProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex h-10 w-full items-center rounded-lg px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
        isActive
          ? "bg-brand-soft font-medium text-ink"
          : "text-fog hover:bg-wash hover:text-ink",
        isCollapsed && "justify-center px-0",
        className
      )}
    >
      <Icon className={cn("h-[18px] w-[18px] shrink-0", !isCollapsed && "mr-2.5")} />
      {!isCollapsed && <span className="min-w-0 flex-1 truncate text-left">{label}</span>}
    </button>
  );
}
