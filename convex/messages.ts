import { ConvexError, v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { scanChannelMessages } from "./scan";

const SEARCH_DEPTH_PER_CHANNEL = 2000;

// A positive integer no larger than `max`.
function clampLimit(limit: number | undefined, fallback: number, max: number) {
    if (limit === undefined || !Number.isFinite(limit) || limit < 1) return fallback;
    return Math.min(max, Math.floor(limit));
}

type Category = "images" | "videos" | "audio" | "documents";

const EXT_KIND: Record<string, Category> = {
    jpg: "images", jpeg: "images", png: "images", gif: "images", webp: "images",
    avif: "images", bmp: "images", ico: "images", svg: "images", heic: "images",
    heif: "images", tif: "images", tiff: "images",
    mp4: "videos", m4v: "videos", webm: "videos", mov: "videos", avi: "videos",
    mkv: "videos", ogv: "videos",
    mp3: "audio", wav: "audio", ogg: "audio", oga: "audio", m4a: "audio",
    aac: "audio", opus: "audio", flac: "audio",
};

// Same buckets as the file list. A missing type falls back to the extension,
// and Windows' video/mp2t label on .ts/.tsx stays a document. Otherwise a
// file is dropped by whichever side disagrees.
function categoryOf(type: unknown, name?: unknown): Category {
    const mime = typeof type === "string" ? type.split(";")[0].trim().toLowerCase() : "";
    const fileName = typeof name === "string" ? name.toLowerCase() : "";
    if ((fileName.endsWith(".ts") || fileName.endsWith(".tsx")) && mime === "video/mp2t") {
        return "documents";
    }
    const ext = fileName.slice(fileName.lastIndexOf(".") + 1);
    const resolved = mime && mime !== "application/octet-stream" ? mime : "";
    if (resolved.startsWith("image/")) return "images";
    if (resolved.startsWith("video/")) return "videos";
    if (resolved.startsWith("audio/")) return "audio";
    if (!resolved && EXT_KIND[ext]) return EXT_KIND[ext];
    return "documents";
}

// The attachments of a message as media entries with unique ids.
function mediaOf(message: Doc<"messages">) {
    const attachments = message.richContent?.attachments;
    if (!Array.isArray(attachments)) return [];
    return attachments.flatMap((attachment: any, index: number) =>
        attachment
            ? [{
                id: `${message._id}_${index}_${attachment.name}`,
                name: String(attachment.name ?? "file"),
                url: attachment.url,
                type: String(attachment.type ?? ""),
                size: attachment.size,
                category: categoryOf(attachment.type, attachment.name),
                messageId: message._id,
                channelId: message.channelId,
                uploadedBy: message.userName,
                uploadedAt: message.createdAt,
            }]
            : []);
}

function workspaceChannels(ctx: QueryCtx, workspaceId: Id<"workspaces">) {
    return ctx.db
        .query("channels")
        .withIndex("by_workspace_id", (q) => q.eq("workspaceId", workspaceId))
        .collect();
}

// Drop channels the caller cannot show before scanning. Otherwise their hits
// fill `limit` and crowd out messages the reader is allowed to see.
function omitChannels(
    channels: Doc<"channels">[],
    excludeChannelIds: Id<"channels">[] | undefined,
) {
    if (!excludeChannelIds?.length) return channels;
    const hidden = new Set<string>(excludeChannelIds);
    return channels.filter((channel) => !hidden.has(channel._id));
}

const hasAttachments = (richContent: any) =>
    Array.isArray(richContent?.attachments) && richContent.attachments.length > 0;

const mediaType = v.optional(v.union(
    v.literal("all"),
    v.literal("images"),
    v.literal("videos"),
    v.literal("audio"),
    v.literal("documents")
));

// Get messages for a channel (latest `limit`, or older than `before`)
export const getMessages = query({
    args: {
        channelId: v.id("channels"),
        limit: v.optional(v.number()),
        before: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const before = args.before;
        let q = ctx.db
            .query("messages")
            .withIndex("by_channel_id", (q) => q.eq("channelId", args.channelId))
            .order("desc");

        if (before !== undefined) {
            q = q.filter((q) => q.lt(q.field("createdAt"), before));
        }

        const messages = await q.take(clampLimit(args.limit, 50, 2000));

        return messages.reverse(); // Return in chronological order
    },
});

// Get a single message by id (for jump-to-parent outside loaded history)
export const getMessageById = query({
    args: {
        messageId: v.id("messages"),
    },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.messageId);
    },
});

// Get reply counts for a batch of message ids (single round-trip)
export const getReplyCounts = query({
    args: {
        replyIds: v.array(v.id("messages")),
    },
    handler: async (ctx, args) => {
        const counts: Record<string, number> = {};
        // Newest ids matter most; stay inside the per-query read limits.
        let budget = 10_000;
        for (const replyId of Array.from(new Set(args.replyIds)).slice(-1000)) {
            if (budget <= 0) break;
            const replies = await ctx.db
                .query("messages")
                .withIndex("by_reply_to", (q) => q.eq("replyToId", replyId))
                .take(Math.min(200, budget));
            budget -= replies.length;
            counts[replyId] = replies.length;
        }
        return counts;
    },
});

// Get replies to a message, oldest first
export const getReplies = query({
    args: {
        replyToId: v.id("messages"),
    },
    handler: async (ctx, args) => {
        const replies = await ctx.db
            .query("messages")
            .withIndex("by_reply_to", (q) => q.eq("replyToId", args.replyToId))
            .collect();
        replies.sort((a, b) => a.createdAt - b.createdAt);
        return replies;
    },
});

// Get pinned messages for a channel, most recently pinned first
export const getPinnedMessages = query({
    args: {
        channelId: v.id("channels"),
    },
    handler: async (ctx, args) => {
        const messages = await ctx.db
            .query("messages")
            .withIndex("by_channel_id", (q) => q.eq("channelId", args.channelId))
            .collect();
        return messages
            .filter((m) => m.isPinned)
            .sort((a, b) => (b.pinnedAt || 0) - (a.pinnedAt || 0));
    },
});

// Pin a message (no roles exist yet, so anyone in the workspace can pin)
export const pinMessage = mutation({
    args: {
        messageId: v.id("messages"),
    },
    handler: async (ctx, args) => {
        const message = await ctx.db.get(args.messageId);
        if (!message) {
            throw new Error("Message not found");
        }
        await ctx.db.patch(args.messageId, {
            isPinned: true,
            pinnedAt: Date.now(),
        });
        return args.messageId;
    },
});

// Unpin a message
export const unpinMessage = mutation({
    args: {
        messageId: v.id("messages"),
    },
    handler: async (ctx, args) => {
        const message = await ctx.db.get(args.messageId);
        if (!message) {
            throw new Error("Message not found");
        }
        await ctx.db.patch(args.messageId, {
            isPinned: false,
            pinnedAt: undefined,
        });
        return args.messageId;
    },
});

// Get all media files from messages across a workspace
export const getWorkspaceMedia = query({
    args: {
        workspaceId: v.id("workspaces"),
        mediaType,
        limit: v.optional(v.number()),
        excludeChannelIds: v.optional(v.array(v.id("channels"))),
    },
    handler: async (ctx, args) => {
        const limit = clampLimit(args.limit, Infinity, 5000);
        const media: Array<ReturnType<typeof mediaOf>[number] & { messageContent: string }> = [];
        const channels = omitChannels(
            await workspaceChannels(ctx, args.workspaceId),
            args.excludeChannelIds,
        );

        await scanChannelMessages(ctx, channels, { maxMatches: limit }, (message) => {
            const found = mediaOf(message).filter((item) =>
                !args.mediaType || args.mediaType === "all" || item.category === args.mediaType);
            for (const item of found) media.push({ ...item, messageContent: message.content });
            return found.length;
        });

        media.sort((a, b) => b.uploadedAt - a.uploadedAt);
        return Number.isFinite(limit) ? media.slice(0, limit) : media;
    },
});

// Get media statistics for a workspace
export const getWorkspaceMediaStats = query({
    args: {
        workspaceId: v.id("workspaces"),
        excludeChannelIds: v.optional(v.array(v.id("channels"))),
    },
    handler: async (ctx, args) => {
        const stats = { total: 0, images: 0, videos: 0, audio: 0, documents: 0, totalSize: 0 };
        const channels = omitChannels(
            await workspaceChannels(ctx, args.workspaceId),
            args.excludeChannelIds,
        );

        await scanChannelMessages(ctx, channels, {}, (message) => {
            for (const item of mediaOf(message)) {
                stats.total++;
                stats[item.category]++;
                stats.totalSize += item.size || 0;
            }
            return 0;
        });

        return stats;
    },
});

// Send a message
export const sendMessage = mutation({
    args: {
        channelId: v.id("channels"),
        content: v.string(),
        userName: v.string(),
        richContent: v.optional(v.any()),
        // Reply functionality
        replyToId: v.optional(v.id("messages")),
        replyToContent: v.optional(v.string()),
        replyToUserName: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        if (!(await ctx.db.get(args.channelId))) {
            throw new ConvexError("This channel no longer exists");
        }
        if (!args.content.trim() && !hasAttachments(args.richContent)) {
            throw new ConvexError("Message cannot be empty");
        }
        const parentGone = args.replyToId && !(await ctx.db.get(args.replyToId));

        const messageId = await ctx.db.insert("messages", {
            channelId: args.channelId,
            content: args.content,
            richContent: args.richContent,
            userId: "session-user", // Simple session-based user ID
            userName: args.userName,
            createdAt: Date.now(),
            isEdited: false,
            // Reply fields
            replyToId: args.replyToId,
            replyToContent: args.replyToContent,
            replyToUserName: args.replyToUserName,
            ...(parentGone && { replyToDeleted: true }),
        });

        return messageId;
    },
});

// Edit a message
export const editMessage = mutation({
    args: {
        messageId: v.id("messages"),
        content: v.string(),
        userName: v.string(), // For session-based verification
        richContent: v.optional(v.any()),
    },
    handler: async (ctx, args) => {
        const message = await ctx.db.get(args.messageId);
        if (!message) {
            throw new Error("Message not found");
        }

        // Check if user owns this message (session-based)
        if (message.userName !== args.userName) {
            throw new Error("Unauthorized to edit this message");
        }

        const richContent = args.richContent ?? message.richContent;
        if (!args.content.trim() && !hasAttachments(richContent)) {
            throw new ConvexError("Message cannot be empty");
        }

        await ctx.db.patch(args.messageId, {
            content: args.content,
            richContent,
            updatedAt: Date.now(),
            isEdited: true,
        });

        // Replies keep a copy of this text. Without this they keep quoting
        // the wording from before the edit.
        const replyToContent = args.content.slice(0, 200);
        if (message.content.slice(0, 200) !== replyToContent) {
            const children = await ctx.db
                .query("messages")
                .withIndex("by_reply_to", (q) => q.eq("replyToId", args.messageId))
                .collect();
            for (const child of children) {
                if (child.replyToContent !== replyToContent) {
                    await ctx.db.patch(child._id, { replyToContent });
                }
            }
        }

        return args.messageId;
    },
});

// Delete a message
export const deleteMessage = mutation({
    args: {
        messageId: v.id("messages"),
        userName: v.string(), // For session-based verification
    },
    handler: async (ctx, args) => {
        const message = await ctx.db.get(args.messageId);
        if (!message) {
            throw new Error("Message not found");
        }

        // Check if user owns this message (session-based)
        if (message.userName !== args.userName) {
            throw new Error("Unauthorized to delete this message");
        }

        // Collect attachment URLs so the client can free storage,
        // and stamp child replies so their quotes show a deleted state
        // instead of dangling at a missing parent.
        const attachments = message.richContent?.attachments as
            | Array<{ url?: string }>
            | undefined;
        const fileUrls = (attachments || [])
            .map((a) => a.url)
            .filter((url): url is string => typeof url === "string");

        const children = await ctx.db
            .query("messages")
            .withIndex("by_reply_to", (q) => q.eq("replyToId", args.messageId))
            .collect();
        for (const child of children) {
            await ctx.db.patch(child._id, { replyToDeleted: true });
        }

        await ctx.db.delete(args.messageId);
        return { messageId: args.messageId, fileUrls };
    },
});

// Search messages in a channel
export const searchMessages = query({
    args: {
        channelId: v.id("channels"),
        searchQuery: v.string(),
        limit: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const needle = args.searchQuery.trim().toLowerCase();
        const channel = needle ? await ctx.db.get(args.channelId) : null;
        if (!channel) return [];

        const limit = clampLimit(args.limit, 100, 500);
        const matches: Doc<"messages">[] = [];
        await scanChannelMessages(
            ctx,
            [channel],
            { perChannel: SEARCH_DEPTH_PER_CHANNEL, maxMatches: limit },
            (message) => {
                if (!matchesText(message, needle)) return 0;
                matches.push(message);
                return 1;
            },
        );

        return matches.reverse(); // Return in chronological order
    },
});

const matchesText = (message: Doc<"messages">, needle: string) =>
    message.content.toLowerCase().includes(needle) ||
    message.userName.toLowerCase().includes(needle);

// Search messages across all channels in a workspace
export const searchWorkspaceMessages = query({
    args: {
        workspaceId: v.id("workspaces"),
        searchQuery: v.string(),
        limit: v.optional(v.number()),
        excludeChannelIds: v.optional(v.array(v.id("channels"))),
    },
    handler: async (ctx, args) => {
        const needle = args.searchQuery.trim().toLowerCase();
        if (!needle) return [];

        const limit = clampLimit(args.limit, 50, 500);
        const matches: Array<Doc<"messages"> & { channelName: string; channelType: string }> = [];
        const channels = omitChannels(
            await workspaceChannels(ctx, args.workspaceId),
            args.excludeChannelIds,
        );
        await scanChannelMessages(
            ctx,
            channels,
            { perChannel: SEARCH_DEPTH_PER_CHANNEL, maxMatches: limit },
            (message, channel) => {
                if (!matchesText(message, needle)) return 0;
                matches.push({ ...message, channelName: channel.name, channelType: channel.type });
                return 1;
            },
        );

        // Sort by creation time (newest first) and apply limit
        return matches.sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
    },
});

// Search files/attachments in a workspace
export const searchWorkspaceFiles = query({
    args: {
        workspaceId: v.id("workspaces"),
        searchQuery: v.string(),
        fileType: mediaType,
        limit: v.optional(v.number()),
        excludeChannelIds: v.optional(v.array(v.id("channels"))),
    },
    handler: async (ctx, args) => {
        const needle = args.searchQuery.trim().toLowerCase();
        if (!needle) return [];

        const limit = clampLimit(args.limit, 50, 500);
        const files: Array<ReturnType<typeof mediaOf>[number] & { channelName: string }> = [];
        const channels = omitChannels(
            await workspaceChannels(ctx, args.workspaceId),
            args.excludeChannelIds,
        );
        await scanChannelMessages(ctx, channels, { maxMatches: limit }, (message, channel) => {
            const found = mediaOf(message).filter((item) =>
                item.name.toLowerCase().includes(needle) &&
                (!args.fileType || args.fileType === "all" || item.category === args.fileType));
            for (const item of found) files.push({ ...item, channelName: channel.name });
            return found.length;
        });

        // Sort by upload time (newest first) and apply limit
        return files.sort((a, b) => b.uploadedAt - a.uploadedAt).slice(0, limit);
    },
});

// Messages from others that mention `userName` or reply to them, newest first
export const getMentions = query({
    args: {
        workspaceId: v.id("workspaces"),
        userName: v.string(),
        limit: v.optional(v.number()),
        excludeChannelIds: v.optional(v.array(v.id("channels"))),
    },
    handler: async (ctx, args) => {
        const me = args.userName.trim().toLowerCase();
        if (!me) return [];

        // The text parser only captures one word, so also look for the full
        // "@name" (names with spaces or punctuation).
        const escaped = me.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const atName = new RegExp(`(^|\\s)@${escaped}(?![\\p{L}\\p{N}_])`, "iu");

        const limit = clampLimit(args.limit, 30, 100);
        const results: Array<Doc<"messages"> & { channelName: string; reason: "mention" | "reply" }> = [];
        const channels = omitChannels(
            await workspaceChannels(ctx, args.workspaceId),
            args.excludeChannelIds,
        );
        await scanChannelMessages(
            ctx,
            channels,
            { perChannel: 1000, maxMatches: limit },
            (message, channel) => {
                if (message.userName.toLowerCase() === me) return 0;
                const mentions = message.richContent?.mentions;
                const mentioned =
                    (Array.isArray(mentions) &&
                        mentions.some((m: unknown) => typeof m === "string" && m.toLowerCase() === me)) ||
                    atName.test(message.content);
                const replied = message.replyToUserName?.toLowerCase() === me;
                if (!mentioned && !replied) return 0;
                results.push({ ...message, channelName: channel.name, reason: mentioned ? "mention" : "reply" });
                return 1;
            },
        );

        return results.sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
    },
});
