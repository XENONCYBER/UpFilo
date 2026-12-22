"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AtSign,
  ChevronDown,
  FolderPlus,
  Files,
  LayoutGrid,
  LinkIcon,
  LogOut,
  Search,
  Settings,
} from "lucide-react";
import { toast } from "sonner";

import { LogoIcon } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { UserAvatar } from "./user-avatar";
import { useUserSession } from "./user-session-provider";
import { ChannelGroup, ChannelRow } from "./workspace/channel-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CreateChannelGroupModal } from "@/features/channels/components/create-channel-group-modal";
import { useGetActiveUsersWithPresence } from "@/features/workspaces/api/use-get-active-users-with-presence";
import { useUpdateUserPresence } from "@/features/workspaces/api/use-update-user-presence";
import type { Channel, ChannelTree } from "@/lib/channels";
import { cn } from "@/lib/utils";
import { Id } from "../../convex/_generated/dataModel";

export type Section = "channel" | "files" | "mentions" | "settings";

interface SidebarProps {
  workspace: { _id: Id<"workspaces">; name: string };
  tree: ChannelTree | undefined;
  section: Section;
  selectedChannelId?: string;
  onSectionChange: (section: Section) => void;
  onChannelSelect: (channel: Channel) => void;
  onSearch: () => void;
}

export const copyInviteLink = async () => {
  const url = `${window.location.origin}${window.location.pathname}`;
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Invite link copied", {
      description: "Anyone with the link can join.",
    });
  } catch {
    toast.error("Copying is blocked by your browser.", { description: url });
  }
};

export function Sidebar({
  workspace,
  tree,
  section,
  selectedChannelId,
  onSectionChange,
  onChannelSelect,
  onSearch,
}: SidebarProps) {
  const [isMac, setIsMac] = useState(false);
  useEffect(() => setIsMac(/Mac|iPhone|iPad/.test(navigator.userAgent)), []);
  const [createOpen, setCreateOpen] = useState(false);
  const router = useRouter();
  const { userName, clearUserName } = useUserSession();
  const { updatePresence } = useUpdateUserPresence();
  const { data: activeUsers } = useGetActiveUsersWithPresence({
    workspaceId: workspace._id,
    timeWindow: 5 * 60 * 1000,
  });

  const others = (activeUsers ?? []).filter(
    (user: { userName: string }) => user.userName !== userName
  );
  const activeChannel = section === "channel" ? selectedChannelId : undefined;

  const leave = async () => {
    if (userName) {
      // Going offline is a courtesy. Leaving must work without it.
      await updatePresence({
        userName,
        workspaceId: workspace._id,
        status: "offline",
      }).catch(() => {});
    }
    router.push("/");
    clearUserName(workspace._id, { keepShown: true });
  };

  const nav = [
    { id: "files", label: "Files", icon: Files },
    { id: "mentions", label: "Mentions and replies", icon: AtSign },
  ] as const;

  return (
    <div className="flex h-full flex-col">
      <div className="px-2 pt-2">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex h-11 w-full items-center gap-2.5 rounded-md px-2 text-left hover:bg-ink/[0.06] data-[state=open]:bg-ink/[0.06]">
            <LogoIcon size={26} className="shrink-0" />
            <span className="min-w-0 truncate text-[0.9375rem] font-bold tracking-[-0.01em]">
              {workspace.name}
            </span>
            <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-fog" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="w-[var(--radix-dropdown-menu-trigger-width)]"
          >
            <DropdownMenuItem onSelect={copyInviteLink}>
              <LinkIcon /> Copy invite link
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onSectionChange("settings")}>
              <Settings /> Workspace settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/">
                <LayoutGrid /> All workspaces
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          onClick={onSearch}
          className="mt-1.5 flex h-10 w-full items-center gap-2 rounded-md bg-paper px-2.5 text-sm text-fog ring-1 ring-line transition-colors hover:text-ink hover:ring-fog/40 sm:h-9"
        >
          <Search className="h-4 w-4" />
          Search
          <kbd className="ml-auto hidden font-sans text-xs text-fog md:block">
            {isMac ? "⌘K" : "Ctrl K"}
          </kbd>
        </button>
      </div>

      <nav
        aria-label="Workspace"
        className="min-h-0 flex-1 overflow-y-auto px-2 pb-4 pt-3"
      >
        <ul className="space-y-px">
          {nav.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => onSectionChange(id)}
                aria-current={section === id ? "page" : undefined}
                className={cn(
                  "flex min-h-10 w-full items-center gap-2 rounded-md px-2 text-left text-sm transition-colors duration-150 sm:min-h-8",
                  section === id
                    ? "bg-brand font-semibold text-brand-ink"
                    : "font-medium text-fog hover:bg-ink/[0.06] hover:text-ink"
                )}
              >
                <Icon className="h-4 w-4 opacity-75" />
                {label}
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex items-center justify-between pl-2 pr-0.5">
          <h2 className="text-sm font-bold">Channels</h2>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="icon-btn hover:bg-ink/[0.07] sm:!h-7 sm:!w-7"
            title="New folder"
            aria-label="New folder"
          >
            <FolderPlus className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-1 space-y-1">
          {tree === undefined ? (
            <div className="space-y-2.5 px-2 pt-1">
              <div className="skeleton h-4 w-24" />
              <div className="skeleton h-4 w-36" />
              <div className="skeleton h-4 w-32" />
            </div>
          ) : (
            <>
              {tree.ungroupedChannels.length > 0 && (
                <ul className="space-y-px">
                  {tree.ungroupedChannels.map((channel) => (
                    <ChannelRow
                      key={channel._id}
                      channel={channel}
                      isActive={channel._id === activeChannel}
                      onSelect={() => onChannelSelect(channel)}
                    />
                  ))}
                </ul>
              )}
              {[...tree.groupedChannels]
                .sort(
                  (a, b) =>
                    Number(a.type === "user") - Number(b.type === "user")
                )
                .map((folder) => (
                  <ChannelGroup
                    key={folder._id}
                    folder={folder}
                    workspaceId={workspace._id}
                    selectedChannelId={activeChannel}
                    onSelect={onChannelSelect}
                  />
                ))}
              {tree.groupedChannels.length === 0 &&
                tree.ungroupedChannels.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="flex min-h-10 w-full items-center gap-2 rounded-md px-2 text-left text-sm font-medium text-brand-deep hover:bg-brand-soft"
                  >
                    <FolderPlus className="h-4 w-4" /> Create the first folder
                  </button>
                )}
            </>
          )}
        </div>

        {others.length > 0 && (
          <div className="mt-6 px-2">
            <h2 className="text-sm font-bold">Here now</h2>
            <ul className="mt-2.5 space-y-2.5">
              {others.map((user: any) => (
                <li
                  key={user.userName}
                  className="flex items-center gap-2.5 text-sm font-medium"
                >
                  <UserAvatar
                    name={user.userName}
                    size="sm"
                    status={user.status}
                    ring="ring-shell"
                  />
                  <span className="truncate">{user.userName}</span>
                  {user.status === "away" && (
                    <span className="ml-auto text-xs font-normal text-fog">
                      Away
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </nav>

      <div className="flex items-center gap-1 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
        <UserAvatar
          name={userName ?? "?"}
          size="sm"
          status="online"
          ring="ring-shell"
        />
        <p className="ml-1.5 min-w-0 flex-1 truncate text-sm font-semibold">
          {userName}
        </p>
        <ThemeToggle className="hover:bg-ink/[0.07]" />
        <button
          type="button"
          onClick={leave}
          className="icon-btn hover:bg-ink/[0.07]"
          title="Leave and change name"
          aria-label="Leave workspace"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      <CreateChannelGroupModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        workspaceId={workspace._id}
      />
    </div>
  );
}
