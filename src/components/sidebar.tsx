"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Image, Search, Plus, ChevronDown } from "lucide-react";
import { WorkspaceUserSection } from "./workspace/workspace-user-section";
import { ChannelGroup } from "./workspace/channel-group";
import { ChannelItem } from "./workspace/channel-item";
import { cn } from "@/lib/utils";
import { useGetChannelsWithGroups } from "@/features/channels/api/use-get-channels-with-groups";
import { useGetChannelGroups } from "@/features/channels/api/use-get-channel-groups";
import { CreateChannelGroupModal } from "@/features/channels/components/create-channel-group-modal";
import { Id } from "../../convex/_generated/dataModel";
import { ActiveUsers } from "./workspace/active-users";
import { useGetActiveUsersWithPresence } from "@/features/workspaces/api/use-get-active-users-with-presence";
import { useUserSession } from "./user-session-provider";
import { useRouter } from "next/navigation";
import { useUpdateUserPresence } from "@/features/workspaces/api/use-update-user-presence";

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  activeSection: string;
  onSectionChange: (section: string) => void;
  onChannelSelect?: (channelId: string, channelType: "group" | "user") => void;
  workspaceId: Id<"workspaces">;
  selectedChannelId?: string;
  onCollapseChange?: (collapsed: boolean) => void;
  className?: string;
}

export function Sidebar({
  isOpen,
  onToggle,
  activeSection,
  onSectionChange,
  onChannelSelect,
  workspaceId,
  selectedChannelId,
  onCollapseChange,
  className,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [createGroupModalOpen, setCreateGroupModalOpen] = useState(false);
  const [createUserModalOpen, setCreateUserModalOpen] = useState(false);
  const [channelsExpanded, setChannelsExpanded] = useState(true);
  const [dmsExpanded, setDmsExpanded] = useState(true);

  const { userName, clearUserName } = useUserSession();
  const router = useRouter();
  const { updatePresence } = useUpdateUserPresence();

  const handleLogout = async () => {
    if (userName && workspaceId) {
      try {
        await updatePresence({ userName, workspaceId, status: "offline" });
      } catch (error) {
        console.error("Failed to update presence on logout:", error);
      }
    }
    clearUserName();
    router.push("/");
  };

  const { data: activeUsers, isLoading: activeUsersLoading } =
    useGetActiveUsersWithPresence({ workspaceId, timeWindow: 5 * 60 * 1000 });

  const { data: channelsWithGroups } = useGetChannelsWithGroups({
    workspaceId,
  });
  const { data: groupChannelGroups } = useGetChannelGroups({
    workspaceId,
    type: "group",
  });
  const { data: userChannelGroups } = useGetChannelGroups({
    workspaceId,
    type: "user",
  });

  const handleChannelSelect = (channel: any) => {
    onChannelSelect?.(channel._id || channel.id, channel.type);
    onSectionChange("channels");
  };

  const transformGroupData = (groups: any[], type: "group" | "user") => {
    if (!channelsWithGroups || !groups) return [];
    return groups.map((group: any) => ({
      id: group._id,
      name: group.name,
      type: group.type,
      isExpanded: group.isExpanded || true,
      channels: (
        channelsWithGroups.groupedChannels.find(
          (gc: any) => gc._id === group._id
        )?.channels || []
      ).map((channel: any) => ({
        _id: channel._id,
        name: channel.name,
        type: channel.type,
        subType: channel.subType,
        isActive: channel._id === selectedChannelId,
        description: channel.description || "",
      })),
    }));
  };

  const groupChannels = transformGroupData(groupChannelGroups || [], "group");
  const userChannels = transformGroupData(userChannelGroups || [], "user");

  const ungroupedChannels =
    channelsWithGroups?.ungroupedChannels?.map((channel: any) => ({
      id: channel._id,
      name: channel.name,
      type: channel.type,
      subType: channel.subType,
      isActive: channel._id === selectedChannelId,
      description: channel.description || "",
    })) || [];

  const matchesSearch = (name: string) =>
    !searchQuery.trim() ||
    name.toLowerCase().includes(searchQuery.trim().toLowerCase());

  return (
    <>
      <CreateChannelGroupModal
        open={createGroupModalOpen}
        onOpenChange={setCreateGroupModalOpen}
        type="group"
        workspaceId={workspaceId}
      />
      <CreateChannelGroupModal
        open={createUserModalOpen}
        onOpenChange={setCreateUserModalOpen}
        type="user"
        workspaceId={workspaceId}
      />

      {!isOpen ? null : (
        <aside
          className={cn(
            "flex h-full w-60 flex-col border-r border-line bg-wash",
            className
          )}
        >
          <div className="p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fog" />
              <Input
                placeholder="Search channels"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 bg-paper pl-9 text-sm"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 pb-3 custom-scrollbar">
            <button
              onClick={() => onSectionChange("mediaGallery")}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm",
                activeSection === "mediaGallery"
                  ? "bg-brand-soft font-medium text-ink"
                  : "text-fog hover:bg-brand-soft/60 hover:text-ink"
              )}
            >
              <Image className="h-4 w-4 shrink-0" />
              <span>Media gallery</span>
            </button>

            <div className="pt-4">
              <div className="group flex w-full items-center justify-between px-2.5 py-1">
                <button
                  onClick={() => setChannelsExpanded(!channelsExpanded)}
                  className="flex items-center gap-1.5 text-[13px] font-medium text-fog"
                >
                  Channels
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform",
                      !channelsExpanded && "-rotate-90"
                    )}
                  />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setCreateGroupModalOpen(true);
                  }}
                  className="rounded-md p-1 text-fog opacity-0 hover:bg-paper hover:text-ink group-hover:opacity-100"
                  title="Add channel"
                  aria-label="Add channel"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {channelsExpanded && (
                <div className="mt-1 space-y-px">
                  {groupChannels
                    .filter((g) => matchesSearch(g.name))
                    .map((group) => (
                      <ChannelGroup
                        key={group.id}
                        id={group.id}
                        name={group.name}
                        channels={group.channels.filter((c: any) =>
                          matchesSearch(c.name)
                        )}
                        type={group.type}
                        isExpanded={group.isExpanded}
                        onChannelSelect={handleChannelSelect}
                      />
                    ))}
                  {ungroupedChannels
                    .filter(
                      (channel) =>
                        channel.type === "group" &&
                        matchesSearch(channel.name)
                    )
                    .map((channel) => (
                      <ChannelItem
                        key={channel.id}
                        channel={{
                          id: channel.id,
                          name: channel.name,
                          type: channel.subType as any,
                          isActive: channel.isActive,
                          description: channel.description,
                        }}
                        onClick={() => handleChannelSelect(channel)}
                      />
                    ))}
                </div>
              )}
            </div>

            <div className="pt-4">
              <div className="group flex w-full items-center justify-between px-2.5 py-1">
                <button
                  onClick={() => setDmsExpanded(!dmsExpanded)}
                  className="flex items-center gap-1.5 text-[13px] font-medium text-fog"
                >
                  People
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform",
                      !dmsExpanded && "-rotate-90"
                    )}
                  />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setCreateUserModalOpen(true);
                  }}
                  className="rounded-md p-1 text-fog opacity-0 hover:bg-paper hover:text-ink group-hover:opacity-100"
                  title="Add person"
                  aria-label="Add person"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {dmsExpanded && (
                <div className="mt-1 space-y-px">
                  {userChannels
                    .filter((g) => matchesSearch(g.name))
                    .map((group) => (
                      <ChannelGroup
                        key={group.id}
                        id={group.id}
                        name={group.name}
                        channels={group.channels.filter((c: any) =>
                          matchesSearch(c.name)
                        )}
                        type={group.type}
                        isExpanded={group.isExpanded}
                        onChannelSelect={handleChannelSelect}
                      />
                    ))}
                  {ungroupedChannels
                    .filter(
                      (channel) =>
                        channel.type === "user" &&
                        matchesSearch(channel.name)
                    )
                    .map((channel) => (
                      <ChannelItem
                        key={channel.id}
                        channel={{
                          id: channel.id,
                          name: channel.name,
                          type: channel.subType as any,
                          isActive: channel.isActive,
                          description: channel.description,
                        }}
                        onClick={() => handleChannelSelect(channel)}
                      />
                    ))}
                </div>
              )}
            </div>

            {!activeUsersLoading && activeUsers && activeUsers.length > 0 && (
              <div className="pt-4">
                <div className="px-2.5 py-1">
                  <span className="text-[13px] font-medium text-fog">
                    Here now ({activeUsers.length})
                  </span>
                </div>
                <div className="mt-1">
                  <ActiveUsers users={activeUsers} />
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-line bg-paper p-2">
            <WorkspaceUserSection
              userName={userName || "Guest"}
              isCollapsed={false}
              onLogout={handleLogout}
            />
          </div>
        </aside>
      )}
    </>
  );
}
