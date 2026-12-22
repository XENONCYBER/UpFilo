"use client";

import { createContext, ReactNode, useContext } from "react";
import { Menu, PanelLeft } from "lucide-react";

export const SidebarControlContext = createContext<{
  isOpen: boolean;
  toggle: () => void;
}>({ isOpen: true, toggle: () => {} });

interface PanelHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
}

/** The bar on top of every main panel. Also holds the sidebar control. */
export function PanelHeader({ title, subtitle, children }: PanelHeaderProps) {
  const { isOpen, toggle } = useContext(SidebarControlContext);
  const label = isOpen ? "Hide sidebar" : "Show sidebar";

  return (
    <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line px-2 sm:gap-2 sm:px-3">
      <button
        type="button"
        onClick={toggle}
        className="icon-btn"
        title={label}
        aria-label={label}
        aria-expanded={isOpen}
      >
        <Menu className="h-5 w-5 md:hidden" />
        <PanelLeft className="hidden h-4 w-4 md:block" />
      </button>
      <h1 className="flex min-w-0 items-center gap-1.5 text-base font-bold tracking-[-0.01em]">
        {title}
      </h1>
      {subtitle && (
        <p className="ml-1 hidden min-w-0 flex-1 truncate border-l border-line pl-3 text-meta text-fog lg:block">
          {subtitle}
        </p>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        {children}
      </div>
    </header>
  );
}
