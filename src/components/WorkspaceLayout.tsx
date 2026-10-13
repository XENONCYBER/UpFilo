"use client";

import { useState, useEffect, useCallback } from "react";
import { Sidebar } from "./sidebar";
import { WorkspaceHeader } from "./WorkspaceHeader";
import { ChannelView } from "./channel-view";
import { MediaGallery } from "./media-gallery";
import { NameInputDialog } from "./name-input-dialog";
import { SearchModal } from "./SearchModal";
import { useUserSession } from "./user-session-provider";
import { useGetWorkspaceByCustomId } from "@/features/workspaces/api/use-get-workspace-by-custom-id";
import { useGetChannelsWithGroups } from "@/features/channels/api/use-get-channels";
import { useUpdateUserPresence } from "@/features/workspaces/api/use-update-user-presence";
import { useCleanupInactiveUsers } from "@/features/workspaces/api/use-cleanup-inactive-users";
import { getUserColor, getUserInitials } from "@/lib/user-colors";
import { cn } from "@/lib/utils";

interface WorkspaceLayoutProps {
  workspaceId: string; // Now expects custom ID string
  children?: React.ReactNode;
  className?: string;
}

export function WorkspaceLayout({
  workspaceId,
  children,
  className,
}: WorkspaceLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeSection, setActiveSection] = useState("channels");
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<
    string | null
  >(null);
  const [selectedChannel, setSelectedChannel] = useState<{
    id: string;
    type: "group" | "user";
  } | null>(null);

  // Check for mobile device
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);

      // Don't auto-close sidebar on resize if a dialog or menu is open (keyboard opening on mobile triggers resize)
      const hasOpenDialog = document.querySelector(
        '[role="dialog"], [role="alertdialog"], [role="menu"], [data-state="open"]'
      );

      if (mobile && !hasOpenDialog) {
        setSidebarOpen(false);
        setSidebarCollapsed(false);
      } else if (!mobile) {
        setSidebarOpen(true);
      }
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // User session integration
  const { userName, setUserName, hasUserNameForWorkspace } = useUserSession();
  const { data: workspace, isLoading: isWorkspaceLoading } =
    useGetWorkspaceByCustomId({ customId: workspaceId });
  const { data: channelsWithGroups } = useGetChannelsWithGroups({
    workspaceId: workspace?._id!,
  });

  // User presence tracking
  const { updatePresence } = useUpdateUserPresence();
  const { cleanupInactiveUsers } = useCleanupInactiveUsers();

  // Check if user has a name for this workspace
  const [shouldShowDialog, setShouldShowDialog] = useState(false);

  useEffect(() => {
    if (workspace?._id) {
      const hasName = hasUserNameForWorkspace(workspace._id);
      if (hasName) {
        // Load the existing username
        const storageKey = `upfilo-user-name-${workspace._id}`;
        const savedName = sessionStorage.getItem(storageKey);
        if (savedName && savedName !== userName) {
          setUserName(savedName);
        }
        setShouldShowDialog(false);
      } else {
        setShouldShowDialog(true);
      }
    }
  }, [workspace?._id, hasUserNameForWorkspace, userName, setUserName]);

  // Update user presence when user session is established
  useEffect(() => {
    // Never record presence while the name gate is open: a nameless
    // entry would show up as "Guest" in the member list.
    if (workspace?._id && userName && !shouldShowDialog) {
      const updateUserPresenceStatus = async () => {
        try {
          await updatePresence({
            userName,
            workspaceId: workspace._id,
            status: "online",
          });
        } catch (error) {
          console.error("Failed to update user presence:", error);
        }
      };

      updateUserPresenceStatus();

      // Set up periodic presence updates every 30 seconds
      const presenceInterval = setInterval(updateUserPresenceStatus, 30000);

      // Set up cleanup of inactive users every 2 minutes
      const cleanupInterval = setInterval(
        () => {
          cleanupInactiveUsers(workspace._id, 5 * 60 * 1000) // 5 minutes threshold
            .catch((error) =>
              console.error("Failed to cleanup inactive users:", error)
            );
        },
        2 * 60 * 1000
      ); // Every 2 minutes

      // Update presence to offline when user leaves
      const handleBeforeUnload = () => {
        updatePresence({
          userName,
          workspaceId: workspace._id,
          status: "offline",
        });
      };

      // Handle visibility changes (tab switching, minimizing)
      const handleVisibilityChange = () => {
        if (document.hidden) {
          // User switched away - set to away
          updatePresence({
            userName,
            workspaceId: workspace._id,
            status: "away",
          });
        } else {
          // User returned - set to online
          updatePresence({
            userName,
            workspaceId: workspace._id,
            status: "online",
          });
        }
      };

      window.addEventListener("beforeunload", handleBeforeUnload);
      document.addEventListener("visibilitychange", handleVisibilityChange);

      // Cleanup
      return () => {
        clearInterval(presenceInterval);
        clearInterval(cleanupInterval);
        window.removeEventListener("beforeunload", handleBeforeUnload);
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange
        );
        // Set user to offline when component unmounts
        updatePresence({
          userName,
          workspaceId: workspace._id,
          status: "offline",
        });
      };
    }
  }, [workspace?._id, userName, shouldShowDialog, updatePresence]);

  const handleNameSubmit = useCallback(
    async (name: string) => {
      if (workspace) {
        setUserName(name);
        // Store in sessionStorage immediately
        sessionStorage.setItem(`upfilo-user-name-${workspace._id}`, name);
        setShouldShowDialog(false);

        // Update user presence to "online" when they join
        try {
          await updatePresence({
            userName: name,
            workspaceId: workspace._id,
            status: "online",
          });
        } catch (error) {
          console.error("Failed to update user presence:", error);
        }
      }
    },
    [workspace, setUserName, updatePresence]
  );

  // Keyboard shortcut for search (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "k") {
        event.preventDefault();
        setIsSearchModalOpen(true);
      }
      if (event.key === "Escape") {
        setIsSearchModalOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Function to get channel name from ID
  const getChannelName = (channelId: string): string => {
    if (!channelsWithGroups) return channelId;

    // Search through all grouped channels
    for (const group of channelsWithGroups.groupedChannels) {
      const channel = group.channels.find((ch: any) => ch._id === channelId);
      if (channel) return channel.name;
    }

    return channelId; // fallback to ID if not found
  };

  // Don't render if workspace is not loaded yet
  if (isWorkspaceLoading || !workspace) {
    return (
      <div className="flex h-screen items-center justify-center bg-paper">
        <div className="space-y-3 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand"></div>
          <div className="font-medium text-fog">Loading workspace</div>
        </div>
      </div>
    );
  }

  const handleChannelSelect = (
    channelId: string,
    channelType: "group" | "user"
  ) => {
    setSelectedChannel({ id: channelId, type: channelType });
    setActiveSection("channels");

    // Update user presence with current channel
    if (workspace?._id && userName) {
      updatePresence({
        userName,
        workspaceId: workspace._id,
        status: "online",
        currentChannel: channelId as any, // Type assertion for now
      }).catch((error) => {
        console.error("Failed to update presence with channel:", error);
      });
    }
  };

  const renderContent = () => {
    const emptyShell = (title: string, body: string) => (
      <div className="flex flex-1 items-center justify-center bg-paper px-6">
        <div className="mx-auto w-full max-w-md py-12 text-left">
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          <p className="mt-1.5 max-w-[46ch] text-[15px] leading-relaxed text-fog">
            {body}
          </p>
        </div>
      </div>
    );

    switch (activeSection) {
      case "mediaGallery":
        return <MediaGallery className="flex-1" />;
      case "profile":
        return (
          <div className="flex flex-1 items-center justify-center bg-paper px-6">
            <div className="mx-auto w-full max-w-md py-12">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-xl text-lg font-semibold text-white"
                style={{ backgroundColor: getUserColor(userName || "U") }}
              >
                {getUserInitials(userName || "U")}
              </div>
              <h2 className="mt-4 text-xl font-semibold tracking-tight">
                Your profile
              </h2>
              <p className="mt-1 text-[15px] text-fog">
                This name shows next to everything you send here.
              </p>
              <div className="mt-5 space-y-3 rounded-[14px] border border-line p-4">
                <div>
                  <p className="text-[13px] text-fog">Display name</p>
                  <p className="mt-0.5 text-sm font-medium">
                    {userName || "Guest"}
                  </p>
                </div>
                <div className="border-t border-line pt-3">
                  <p className="text-[13px] text-fog">Workspace</p>
                  <p className="mt-0.5 text-sm font-medium">
                    {workspace?.name || "Unknown"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        );
      case "notifications":
        return emptyShell(
          "Notifications",
          "Nothing new. Mentions and replies will show up here when someone needs you."
        );
      case "settings":
        return (
          <div className="flex flex-1 items-center justify-center bg-paper px-6">
            <div className="mx-auto w-full max-w-md py-12">
              <h2 className="text-xl font-semibold tracking-tight">
                Workspace settings
              </h2>
              <p className="mt-1 text-[15px] text-fog">
                The basics for {workspace?.name || "this workspace"}.
              </p>
              <div className="mt-5 divide-y divide-line rounded-[14px] border border-line">
                {[
                  ["General", "Name and description"],
                  ["Members", "Who is here and what they can do"],
                  ["Files", "Storage, uploads, and cleanup"],
                ].map(([t, d]) => (
                  <div key={t} className="px-4 py-3.5">
                    <p className="text-sm font-medium">{t}</p>
                    <p className="text-[13px] text-fog">{d}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      case "channels":
        return selectedChannel ? (
          <ChannelView
            channelId={selectedChannel.id}
            workspaceId={workspace?._id}
            channelName={getChannelName(selectedChannel.id)}
            channelType={selectedChannel.type === "user" ? "user" : "text"}
            highlightedMessageId={highlightedMessageId}
            onHighlightClear={() => setHighlightedMessageId(null)}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center bg-paper px-6">
            <div className="mx-auto w-full max-w-md py-12">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-lg font-semibold text-ink">
                #
              </div>
              <h2 className="mt-4 text-xl font-semibold tracking-tight">
                Pick a channel to start
              </h2>
              <p className="mt-1.5 text-[15px] leading-relaxed text-fog">
                Channels keep conversations tidy. Choose one on the left, or
                create a new one for your topic.
              </p>
            </div>
          </div>
        );
      default:
        return (
          children || (
            <div className="flex flex-1 items-center justify-center bg-paper px-6">
              <div className="mx-auto w-full max-w-md py-12">
                <h2 className="text-2xl font-semibold tracking-tight">
                  Welcome to {workspace?.name || "UpFilo"}
                </h2>
                <p className="mt-2 text-[15px] leading-relaxed text-fog">
                  {userName ? `Hello ${userName}. ` : ""}Choose where to go
                  first. Everything saves as you type.
                </p>
                <div className="mt-5 grid gap-3">
                  <button
                    onClick={() => setActiveSection("channels")}
                    className="rounded-[12px] border border-line p-4 text-left hover:border-brand/40 hover:bg-wash"
                  >
                    <span className="text-sm font-medium">
                      Browse channels
                    </span>
                    <span className="mt-0.5 block text-[13px] text-fog">
                      Join a conversation with your team
                    </span>
                  </button>
                  <button
                    onClick={() => setActiveSection("mediaGallery")}
                    className="rounded-[12px] border border-line p-4 text-left hover:border-brand/40 hover:bg-wash"
                  >
                    <span className="text-sm font-medium">Open media gallery</span>
                    <span className="mt-0.5 block text-[13px] text-fog">
                      Files, images, and documents in one place
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )
        );
    }
  };

  return (
    <div
      className={cn(
        "flex h-screen h-[100dvh] flex-col overflow-hidden bg-paper text-ink",
        className
      )}
    >
      <NameInputDialog
        isOpen={shouldShowDialog && !isWorkspaceLoading && !!workspace}
        onNameSubmit={handleNameSubmit}
        workspaceName={workspace?.name}
      />

      {/* While the name gate is open, the workspace itself is not
          rendered — nothing behind the dialog can be reached. */}
      {shouldShowDialog ? null : (
        <>
          {/* Top Header - Full Width, Fixed on mobile */}
          <WorkspaceHeader
            workspaceName={workspace?.name}
            onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
            onSearch={() => {
              setIsSearchModalOpen(true);
            }}
            onSidebarCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
            isSidebarCollapsed={sidebarCollapsed}
            className="w-full z-50"
          />

          {/* Main Layout Area - Add top padding on mobile for fixed header */}
          <div className="flex flex-1 overflow-hidden relative w-full md:pt-0 pt-14">
            {/* Mobile Backdrop */}
            {isMobile && sidebarOpen && (
              <div
                className="fixed inset-0 bg-black/30 z-30"
                onClick={(e) => {
                  // Only close if clicking directly on the backdrop, not on dialogs above it
                  const hasOpenDialog = document.querySelector(
                    '[role="dialog"], [role="alertdialog"], [role="menu"], [data-state="open"]'
                  );
                  if (hasOpenDialog) return; // Don't close sidebar if a dialog/menu is open

                  if (e.target === e.currentTarget) {
                    setSidebarOpen(false);
                  }
                }}
              />
            )}

            <Sidebar
              isOpen={sidebarOpen && !sidebarCollapsed}
              onToggle={() => setSidebarOpen(!sidebarOpen)}
              activeSection={activeSection}
              onSectionChange={(section) => {
                setActiveSection(section);
              }}
              onChannelSelect={(channelId, channelType) => {
                handleChannelSelect(channelId, channelType);
                if (isMobile) setSidebarOpen(false);
              }}
              workspaceId={workspace?._id!}
              selectedChannelId={selectedChannel?.id}
              onCollapseChange={setSidebarCollapsed}
              className={cn(
                sidebarOpen && !sidebarCollapsed
                  ? "translate-x-0"
                  : "-translate-x-full md:translate-x-0 md:hidden",
                isMobile
                  ? "fixed left-0 top-14 bottom-0 z-40 h-auto w-[min(18rem,calc(100vw-3rem))]"
                  : "relative h-full"
              )}
            />

            <main className="flex-1 flex flex-col min-h-0 overflow-hidden relative">
              {renderContent()}
            </main>
          </div>

          {/* Search Modal */}
          <SearchModal
            isOpen={isSearchModalOpen}
            onClose={() => setIsSearchModalOpen(false)}
            onMessageSelect={(messageId, channelId) => {
              let channelType: "group" | "user" = "group";
              let channelName = getChannelName(channelId);

              if (channelsWithGroups) {
                for (const group of channelsWithGroups.groupedChannels) {
                  const channel = group.channels.find(
                    (ch: any) => ch._id === channelId
                  );
                  if (channel) {
                    channelType = channel.type === "user" ? "user" : "group";
                    channelName = channel.name;
                    break;
                  }
                }
              }

              setSelectedChannel({ id: channelId, type: channelType });
              setActiveSection("channels");
              setIsSearchModalOpen(false);
              setHighlightedMessageId(messageId);
            }}
            onFileSelect={(fileUrl) => {
              window.open(fileUrl, "_blank");
              setIsSearchModalOpen(false);
            }}
          />
        </>
      )}
    </div>
  );
}
