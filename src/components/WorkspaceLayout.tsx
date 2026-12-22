"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { ChannelView } from "./channel-view";
import { FileViewer, ViewableFile } from "./files/file-viewer";
import { LogoIcon } from "./logo";
import { MediaGallery } from "./media-gallery";
import { MentionsView } from "./mentions-view";
import { NameInputDialog } from "./name-input-dialog";
import { PanelHeader, SidebarControlContext } from "./panel-header";
import { SearchModal } from "./SearchModal";
import { Section, Sidebar } from "./sidebar";
import { useUserSession } from "./user-session-provider";
import { WorkspaceSettings } from "./workspace-settings";
import { buttonVariants } from "@/components/ui/button";
import { useGetChannelsWithGroups } from "@/features/channels/api/use-get-channels-with-groups";
import { useCleanupInactiveUsers } from "@/features/workspaces/api/use-cleanup-inactive-users";
import { useGetWorkspaceByCustomId } from "@/features/workspaces/api/use-get-workspace-by-custom-id";
import { useUpdateUserPresence } from "@/features/workspaces/api/use-update-user-presence";
import {
  Channel,
  ChannelTree,
  findChannel,
  isFolderLocked,
  lockedChannelIds,
} from "@/lib/channels";
import { cn } from "@/lib/utils";
import { Id } from "../../convex/_generated/dataModel";

const HEARTBEAT_MS = 30_000;
const CLEANUP_MS = 2 * 60_000;
const OFFLINE_AFTER_MS = 5 * 60_000;

/** Tells the others in the workspace whether this person is here. */
function usePresence(workspaceId?: Id<"workspaces">, userName?: string | null) {
  const { updatePresence } = useUpdateUserPresence();
  const { cleanupInactiveUsers } = useCleanupInactiveUsers();

  useEffect(() => {
    if (!workspaceId || !userName) return;

    // Presence is best effort. A missed beat must never disturb the chat.
    const report = (status: "online" | "away" | "offline") =>
      updatePresence({ userName, workspaceId, status }).catch(() => {});
    const beat = () => report(document.hidden ? "away" : "online");
    const goOffline = () => report("offline");

    beat();
    const heartbeat = setInterval(beat, HEARTBEAT_MS);
    const cleanup = setInterval(
      () => cleanupInactiveUsers(workspaceId, OFFLINE_AFTER_MS).catch(() => {}),
      CLEANUP_MS
    );
    document.addEventListener("visibilitychange", beat);
    window.addEventListener("pagehide", goOffline);
    return () => {
      clearInterval(heartbeat);
      clearInterval(cleanup);
      document.removeEventListener("visibilitychange", beat);
      window.removeEventListener("pagehide", goOffline);
      goOffline();
    };
  }, [workspaceId, userName, updatePresence, cleanupInactiveUsers]);
}

const readChannelParam = () =>
  new URLSearchParams(window.location.search).get("channel");

const writeChannelParam = (channelId: string | null) => {
  const url = new URL(window.location.href);
  if (channelId) url.searchParams.set("channel", channelId);
  else url.searchParams.delete("channel");
  window.history.replaceState(window.history.state, "", url);
};

export function WorkspaceLayout({ workspaceId }: { workspaceId: string }) {
  const { data: workspace, isLoading } = useGetWorkspaceByCustomId({
    customId: workspaceId,
  });
  const { userName, loadUserName, saveUserName } = useUserSession();
  const [nameChecked, setNameChecked] = useState(false);
  const id = workspace?._id;

  useLayoutEffect(() => {
    if (!id) return;
    loadUserName(id);
    setNameChecked(true);
  }, [id, loadUserName]);

  if (isLoading || (workspace && !nameChecked)) return <ShellSkeleton />;

  if (!workspace) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-6">
        <div className="max-w-md">
          <LogoIcon size={40} />
          <h1 className="mt-6 text-2xl font-bold tracking-[-0.02em]">
            There is no workspace at /{workspaceId}
          </h1>
          <p className="mt-2 text-body text-fog">
            Check the link for typos. If it used to work, someone may have
            deleted the workspace.
          </p>
          <Link href="/" className={cn(buttonVariants(), "mt-6")}>
            See all workspaces
          </Link>
        </div>
      </main>
    );
  }

  if (!userName) {
    return (
      <>
        <ShellSkeleton />
        <NameInputDialog
          open
          dismissible={false}
          title={`Join ${workspace.name}`}
          description="No account needed. This name shows next to your messages."
          label="Your name"
          placeholder="e.g. Mara"
          maxLength={40}
          submitLabel="Join workspace"
          onSubmit={(name) => saveUserName(workspace._id, name)}
        />
      </>
    );
  }

  return <Workspace workspace={workspace} userName={userName} />;
}

function Workspace({
  workspace,
  userName,
}: {
  workspace: { _id: Id<"workspaces">; name: string; description?: string };
  userName: string;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [section, setSection] = useState<Section>("channel");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [targetMessageId, setTargetMessageId] = useState<string | null>(null);
  const [openFile, setOpenFile] = useState<ViewableFile | null>(null);

  const { data } = useGetChannelsWithGroups({ workspaceId: workspace._id });
  const tree = data as ChannelTree | undefined;
  const selected = selectedId ? findChannel(tree, selectedId) : null;

  usePresence(workspace._id, userName);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const openChannel = useCallback((channelId: string) => {
    setSelectedId(channelId);
    setSection("channel");
    setDrawerOpen(false);
    writeChannelParam(channelId);
  }, []);

  // Start in the channel from the address bar, or the first open one. Runs
  // again when the open channel is deleted, by anyone.
  const seenTree = useRef<ChannelTree | undefined>(undefined);
  const seenSelection = useRef<string | null>(null);
  useEffect(() => {
    if (!tree) return;
    const treeChanged = seenTree.current !== tree;
    const selectionChanged = seenSelection.current !== selectedId;
    seenTree.current = tree;
    seenSelection.current = selectedId;

    if (selectedId && findChannel(tree, selectedId)) return;
    // Creating a channel returns its id before this query lists it. The id is
    // not a deleted channel; resetting here sends the reader back to the first one.
    if (selectedId && selectionChanged && !treeChanged) return;

    const fromUrl = readChannelParam();
    const linked = fromUrl ? findChannel(tree, fromUrl) : null;
    if (linked && !(linked.folder && isFolderLocked(linked.folder))) {
      setSelectedId(linked.channel._id);
      return;
    }
    const first =
      tree.groupedChannels.find((f) => f.type === "group" && f.channels.length)
        ?.channels[0] ??
      tree.ungroupedChannels.find((c) => c.type === "group");
    setSelectedId(first?._id ?? null);
    writeChannelParam(first?._id ?? null);
  }, [tree, selectedId]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        setDrawerOpen(false);
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [drawerOpen]);

  const openMessage = (messageId: string, channelId: string) => {
    setSearchOpen(false);
    setTargetMessageId(messageId);
    openChannel(channelId);
  };

  const hiddenChannelIds = lockedChannelIds(tree);
  const sidebarVisible = isMobile ? drawerOpen : !collapsed;

  const sidebarControl = useMemo(
    () => ({
      isOpen: sidebarVisible,
      toggle: () =>
        isMobile ? setDrawerOpen((v) => !v) : setCollapsed((v) => !v),
    }),
    [sidebarVisible, isMobile]
  );

  const clearTarget = useCallback(() => setTargetMessageId(null), []);

  return (
    <SidebarControlContext.Provider value={sidebarControl}>
      <div className="flex h-dvh overflow-hidden bg-shell">
        {isMobile && drawerOpen && (
          <div
            aria-hidden
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-30 animate-fade-in bg-black/45"
          />
        )}
        <aside
          aria-label="Channels"
          inert={!sidebarVisible}
          className={cn(
            "z-40 shrink-0 bg-shell transition-[transform,margin] duration-200 ease-out",
            "max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:w-[min(19rem,86vw)]",
            "md:w-64",
            drawerOpen ? "max-md:shadow-pop" : "max-md:-translate-x-full",
            collapsed && "md:-ml-64"
          )}
        >
          <Sidebar
            workspace={workspace}
            tree={tree}
            section={section}
            selectedChannelId={selectedId ?? undefined}
            onSectionChange={(next) => {
              setSection(next);
              setDrawerOpen(false);
            }}
            onChannelSelect={(channel: Channel) => openChannel(channel._id)}
            onSearch={() => {
              setDrawerOpen(false);
              setSearchOpen(true);
            }}
          />
        </aside>

        <main
          className={cn(
            "min-w-0 flex-1 overflow-hidden bg-paper md:my-2 md:mr-2 md:rounded-xl md:border md:border-line",
            collapsed && "md:ml-2"
          )}
        >
          {section === "files" ? (
            <MediaGallery
              workspaceId={workspace._id}
              hiddenChannelIds={hiddenChannelIds}
              onOpenFile={setOpenFile}
              onOpenMessage={openMessage}
            />
          ) : section === "mentions" ? (
            <MentionsView
              workspaceId={workspace._id}
              userName={userName}
              hiddenChannelIds={hiddenChannelIds}
              onOpenMessage={openMessage}
            />
          ) : section === "settings" ? (
            <WorkspaceSettings key={workspace._id} workspace={workspace} />
          ) : selected ? (
            <ChannelView
              key={selected.channel._id}
              channel={selected.channel}
              workspaceId={workspace._id}
              highlightedMessageId={targetMessageId}
              onHighlightClear={clearTarget}
            />
          ) : (
            <div className="flex h-full flex-col">
              <PanelHeader title="Channels" />
              {tree && (
                <p className="max-w-[44ch] px-6 py-8 text-body text-fog">
                  There are no open channels yet. Use the folder button in the
                  sidebar to make a folder, then add a channel to it.
                </p>
              )}
            </div>
          )}
        </main>

        <SearchModal
          open={searchOpen}
          onOpenChange={setSearchOpen}
          workspaceId={workspace._id}
          hiddenChannelIds={hiddenChannelIds}
          onMessageSelect={openMessage}
          onFileSelect={(file) => {
            setSearchOpen(false);
            setOpenFile(file);
          }}
        />
        <FileViewer file={openFile} onClose={() => setOpenFile(null)} />
      </div>
    </SidebarControlContext.Provider>
  );
}

function ShellSkeleton() {
  return (
    <div
      aria-label="Loading workspace"
      className="flex h-dvh overflow-hidden bg-shell"
    >
      <div className="hidden w-64 shrink-0 space-y-3 p-4 md:block">
        <div className="skeleton h-7 w-40" />
        <div className="skeleton h-9 w-full" />
        <div className="skeleton !mt-8 h-4 w-24" />
        <div className="skeleton h-4 w-36" />
        <div className="skeleton h-4 w-32" />
      </div>
      <div className="flex-1 bg-paper md:my-2 md:mr-2 md:rounded-xl md:border md:border-line">
        <div className="flex h-14 items-center border-b border-line px-4">
          <div className="skeleton h-4 w-32" />
        </div>
      </div>
    </div>
  );
}
