import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";

function normalizeGroupName(raw: string) {
    const name = raw.trim();
    if (!name) throw new ConvexError("Group name is required");
    if (name.length > 80) throw new ConvexError("Group name must be 80 characters or fewer");
    return name;
}

// Passwords are checked on the server only; never send them to clients.
const toPublic = ({ password, ...group }: Doc<"channelGroups">) => ({
    ...group,
    hasPassword: !!password,
});

// Get all channel groups for a workspace
export const getChannelGroups = query({
    args: {
        workspaceId: v.id("workspaces"),
        type: v.optional(v.union(v.literal("group"), v.literal("user"))),
    },
    handler: async (ctx, args) => {
        if (args.type) {
            const groups = await ctx.db
                .query("channelGroups")
                .withIndex("by_workspace_id_and_type", (q) => 
                    q.eq("workspaceId", args.workspaceId).eq("type", args.type!)
                )
                .order("asc")
                .collect();
            return groups.sort((a, b) => a.order - b.order).map(toPublic);
        } else {
            const groups = await ctx.db
                .query("channelGroups")
                .withIndex("by_workspace_id", (q) => q.eq("workspaceId", args.workspaceId))
                .order("asc")
                .collect();
            return groups.sort((a, b) => a.order - b.order).map(toPublic);
        }
    },
});

// Create a new channel group (with optional password for user type)
export const createChannelGroup = mutation({
    args: {
        workspaceId: v.id("workspaces"),
        name: v.string(),
        type: v.union(v.literal("group"), v.literal("user")),
        isExpanded: v.optional(v.boolean()),
        password: v.optional(v.string()), // Only for type: "user"
    },
    handler: async (ctx, args) => {
        const name = normalizeGroupName(args.name);
        if (!(await ctx.db.get(args.workspaceId))) {
            throw new ConvexError("Workspace not found");
        }

        // Next position after the highest order (groups can be reordered)
        const existingGroups = await ctx.db
            .query("channelGroups")
            .withIndex("by_workspace_id_and_type", (q) => 
                q.eq("workspaceId", args.workspaceId).eq("type", args.type)
            )
            .collect();

        const order = existingGroups.reduce((max, g) => Math.max(max, g.order + 1), 0);
        const now = Date.now();

        const groupData: any = {
            name,
            workspaceId: args.workspaceId,
            type: args.type,
            isExpanded: args.isExpanded ?? true,
            order,
            createdAt: now,
            updatedAt: now,
        };
        if (args.type === "user" && args.password) {
            groupData.password = args.password;
        }

        const groupId = await ctx.db.insert("channelGroups", groupData);
        return groupId;
    },
});

// Update a channel group (including password for user type)
export const updateChannelGroup = mutation({
    args: {
        groupId: v.id("channelGroups"),
        name: v.optional(v.string()),
        isExpanded: v.optional(v.boolean()),
        password: v.optional(v.string()), // Only for type: "user"
    },
    handler: async (ctx, args) => {
        if (!(await ctx.db.get(args.groupId))) {
            throw new ConvexError("Channel group not found");
        }

        const updates: any = {
            updatedAt: Date.now(),
        };

        if (args.name !== undefined) {
            updates.name = normalizeGroupName(args.name);
        }

        if (args.isExpanded !== undefined) {
            updates.isExpanded = args.isExpanded;
        }

        if (args.password !== undefined) {
            updates.password = args.password;
        }

        await ctx.db.patch(args.groupId, updates);
    },
});

// Verify password for a user channel group
export const verifyUserGroupPassword = mutation({
    args: {
        groupId: v.id("channelGroups"),
        password: v.string(),
    },
    handler: async (ctx, args) => {
        const group = await ctx.db.get(args.groupId);

        if (!group || group.type !== "user" || !group.password) return false;
        return group.password.trim() === args.password.trim();
    },
});

// Delete a channel group and ALL its related data (channels, messages, media, etc.)
export const deleteChannelGroup = mutation({
    args: {
        groupId: v.id("channelGroups"),
    },
    handler: async (ctx, args) => {
        const group = await ctx.db.get(args.groupId);
        if (!group) {
            throw new ConvexError("Channel group not found");
        }

        // Get all channels in this group
        const channels = await ctx.db
            .query("channels")
            .withIndex("by_group_id", (q) => q.eq("groupId", args.groupId))
            .collect();

        console.log(`Deleting group "${group.name}" with ${channels.length} channels`);

        // Collect all file URLs from all messages for external cleanup
        const fileUrls: string[] = [];

        // Delete all channels and their messages
        for (const channel of channels) {
            // Get all messages in this channel
            const messages = await ctx.db
                .query("messages")
                .withIndex("by_channel_id", (q) => q.eq("channelId", channel._id))
                .collect();

            console.log(`  - Deleting channel "${channel.name}" with ${messages.length} messages`);

            // Delete all messages and collect file URLs
            for (const message of messages) {
                // Extract file URLs from richContent attachments
                if (message.richContent?.attachments && Array.isArray(message.richContent.attachments)) {
                    for (const attachment of message.richContent.attachments) {
                        if (attachment.url) {
                            fileUrls.push(attachment.url);
                        }
                    }
                }
                await ctx.db.delete(message._id);
            }

            // Delete the channel
            await ctx.db.delete(channel._id);
        }

        // Delete the group itself
        await ctx.db.delete(args.groupId);
        
        console.log(`Group "${group.name}" deleted. ${fileUrls.length} files need external cleanup.`);
        
        // Return both the group ID and file URLs for external cleanup
        return {
            groupId: args.groupId,
            fileUrls,
        };
    },
});

// Reorder channel groups
export const reorderChannelGroups = mutation({
    args: {
        workspaceId: v.id("workspaces"),
        type: v.union(v.literal("group"), v.literal("user")),
        groupOrders: v.array(v.object({
            groupId: v.id("channelGroups"),
            order: v.number(),
        })),
    },
    handler: async (ctx, args) => {
        const now = Date.now();
        
        for (const { groupId, order } of args.groupOrders) {
            if (!(await ctx.db.get(groupId))) continue; // deleted meanwhile
            await ctx.db.patch(groupId, {
                order,
                updatedAt: now,
            });
        }
    },
});
