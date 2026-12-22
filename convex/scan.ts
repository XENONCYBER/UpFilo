import type { QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";

// Stay well inside Convex's per-query read limits.
const TOTAL_DOCS = 14_000;
const TOTAL_BYTES = 6_000_000;

// Walk messages newest first across channels. Each channel gets a fair share of
// what is left of the budget. `visit` returns how many matches a message added.
export async function scanChannelMessages(
    ctx: QueryCtx,
    channels: Doc<"channels">[],
    { perChannel = TOTAL_DOCS, maxMatches = Infinity }: { perChannel?: number; maxMatches?: number },
    visit: (message: Doc<"messages">, channel: Doc<"channels">) => number,
) {
    let docs = TOTAL_DOCS;
    let bytes = TOTAL_BYTES;
    for (let i = 0; i < channels.length && docs > 0 && bytes > 0; i++) {
        const channel = channels[i];
        const left = channels.length - i;
        const docCap = Math.min(perChannel, Math.ceil(docs / left));
        const byteCap = Math.ceil(bytes / left);
        let read = 0;
        let size = 0;
        let matches = 0;
        const messages = ctx.db
            .query("messages")
            .withIndex("by_channel_id", (q) => q.eq("channelId", channel._id))
            .order("desc");
        for await (const message of messages) {
            read++;
            size += JSON.stringify(message).length;
            matches += visit(message, channel);
            if (read >= docCap || size >= byteCap || matches >= maxMatches) break;
        }
        docs -= read;
        bytes -= size;
    }
}
