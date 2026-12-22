import { Id } from "../../convex/_generated/dataModel";

export interface Channel {
  _id: Id<"channels">;
  name: string;
  type: "group" | "user";
  subType: "text" | "voice" | "announcement" | "private";
  description?: string;
  groupId?: Id<"channelGroups">;
}

export interface ChannelFolder {
  _id: Id<"channelGroups">;
  name: string;
  type: "group" | "user";
  hasPassword?: boolean;
  channels: Channel[];
}

export interface ChannelTree {
  groupedChannels: ChannelFolder[];
  ungroupedChannels: Channel[];
}

const unlockKey = (groupId: string) => `userGroupPassword:${groupId}`;

export const unlockFolder = (groupId: string) => {
  try {
    sessionStorage.setItem(unlockKey(groupId), "verified");
  } catch {
    // Storage blocked: the password is asked again next time.
  }
};

/** Private folders stay locked until their password is entered in this tab. */
export const isFolderLocked = (folder: ChannelFolder) => {
  if (folder.type !== "user" || folder.hasPassword === false) return false;
  try {
    return sessionStorage.getItem(unlockKey(folder._id)) !== "verified";
  } catch {
    return true;
  }
};

export const findChannel = (tree: ChannelTree | undefined, id: string) => {
  if (!tree) return null;
  for (const folder of tree.groupedChannels) {
    const channel = folder.channels.find((c) => c._id === id);
    if (channel) return { channel, folder };
  }
  const channel = tree.ungroupedChannels.find((c) => c._id === id);
  return channel ? { channel, folder: null } : null;
};

/** Channels whose content must stay out of search, files and mentions. */
export const lockedChannelIds = (tree: ChannelTree | undefined) =>
  new Set<string>(
    (tree?.groupedChannels ?? [])
      .filter(isFolderLocked)
      .flatMap((folder) => folder.channels.map((c) => c._id))
  );

/** Query arg for `lockedChannelIds`. Undefined when there is nothing to hide. */
export const channelIdList = (ids: Set<string>): Id<"channels">[] | undefined =>
  ids.size === 0 ? undefined : (Array.from(ids) as Id<"channels">[]);
