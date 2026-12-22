"use client";

import dynamic from "next/dynamic";
import { Fragment } from "react";

import { findMentions } from "@/lib/mention-module";
import { cn } from "@/lib/utils";

// Loaded on demand: the highlighter is bigger than the rest of the chat.
const CodeBlock = dynamic(() => import("./code-block"), {
  ssr: false,
  loading: () => <div className="skeleton my-1.5 h-16" />,
});

interface Op {
  insert?: unknown;
  attributes?: Record<string, any>;
}

interface Line {
  ops: Op[];
  attributes: Record<string, any>;
}

type Block =
  | { type: "code"; content: string }
  | { type: "list"; ordered: boolean; items: Op[][] }
  | { type: "text"; ops: Op[] };

/** Quill stores block formats on the newline that ends each line. */
function toLines(ops: Op[]): Line[] {
  const lines: Line[] = [];
  let current: Op[] = [];

  for (const op of ops) {
    if (typeof op.insert !== "string") continue;
    const parts = op.insert.split("\n");
    parts.forEach((part, i) => {
      if (part) current.push({ ...op, insert: part });
      if (i < parts.length - 1) {
        lines.push({ ops: current, attributes: op.attributes ?? {} });
        current = [];
      }
    });
  }
  if (current.length > 0) lines.push({ ops: current, attributes: {} });

  // Quill always ends with a newline. Drop trailing blank lines.
  while (
    lines.length > 1 &&
    lines[lines.length - 1].ops.length === 0 &&
    !lines[lines.length - 1].attributes["code-block"]
  ) {
    lines.pop();
  }
  return lines;
}

function toBlocks(ops: Op[]): Block[] {
  const blocks: Block[] = [];
  for (const line of toLines(ops)) {
    const last = blocks[blocks.length - 1];
    if (line.attributes["code-block"]) {
      const text = line.ops.map((op) => op.insert).join("");
      if (last?.type === "code") last.content += `\n${text}`;
      else blocks.push({ type: "code", content: text });
    } else if (line.attributes.list) {
      const ordered = line.attributes.list === "ordered";
      if (last?.type === "list" && last.ordered === ordered) {
        last.items.push(line.ops);
      } else {
        blocks.push({ type: "list", ordered, items: [line.ops] });
      }
    } else {
      blocks.push({ type: "text", ops: line.ops });
    }
  }
  return blocks;
}

function safeHref(link: string) {
  return /^(https?:\/\/|mailto:|tel:)/i.test(link) ? link : `https://${link}`;
}

const linkClass =
  "text-brand-deep underline decoration-brand/40 underline-offset-2 hover:decoration-brand [overflow-wrap:anywhere]";

const URL_PATTERN = /https?:\/\/[^\s<]+[^\s<.,:;"')\]]/g;

/** Plain text with mentions marked and bare addresses made clickable. */
function InlineText({
  text,
  mentions,
  me,
  linkify = true,
}: {
  text: string;
  mentions: string[];
  me?: string;
  linkify?: boolean;
}) {
  const marks = [
    ...findMentions(text, mentions).map((m) => ({ ...m, url: false })),
    ...(linkify
      ? [...text.matchAll(URL_PATTERN)].map((m) => ({
          index: m.index,
          length: m[0].length,
          name: m[0],
          url: true,
        }))
      : []),
  ].sort((a, b) => a.index - b.index);

  const parts: React.ReactNode[] = [];
  let from = 0;
  for (const mark of marks) {
    if (mark.index < from) continue;
    parts.push(text.slice(from, mark.index));
    const value = text.slice(mark.index, mark.index + mark.length);
    parts.push(
      mark.url ? (
        <a
          key={mark.index}
          href={value}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          {value}
        </a>
      ) : (
        <span
          key={mark.index}
          className={cn(
            "rounded px-1 py-px font-semibold",
            mark.name.toLowerCase() === me?.toLowerCase()
              ? "bg-brand text-brand-ink"
              : "bg-brand-soft text-brand-deep"
          )}
        >
          {value}
        </span>
      )
    );
    from = mark.index + mark.length;
  }
  parts.push(text.slice(from));
  return <>{parts}</>;
}

interface MessageContentProps {
  content: string;
  delta?: { ops?: Op[] };
  mentions?: string[];
  me?: string;
}

export function MessageContent({
  content,
  delta,
  mentions = [],
  me,
}: MessageContentProps) {
  const renderOps = (ops: Op[]) =>
    ops.map((op, i) => {
      const a = op.attributes ?? {};
      let node: React.ReactNode = (
        <InlineText
          text={String(op.insert)}
          mentions={mentions}
          me={me}
          linkify={!a.link && !a.code}
        />
      );
      if (a.bold) node = <strong className="font-bold">{node}</strong>;
      if (a.italic) node = <em>{node}</em>;
      if (a.underline) node = <u className="underline-offset-2">{node}</u>;
      if (a.strike) node = <s>{node}</s>;
      if (a.code) {
        node = (
          <code className="rounded bg-wash px-1.5 py-0.5 font-mono text-[0.8125rem]">
            {node}
          </code>
        );
      }
      if (typeof a.link === "string") {
        node = (
          <a
            href={safeHref(a.link)}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            {node}
          </a>
        );
      }
      return <Fragment key={i}>{node}</Fragment>;
    });

  const blocks: Block[] = Array.isArray(delta?.ops)
    ? toBlocks(delta.ops)
    : [{ type: "text", ops: [{ insert: content }] }];

  return (
    <div className="max-w-[75ch] whitespace-pre-wrap text-body [overflow-wrap:anywhere]">
      {blocks.map((block, i) => {
        if (block.type === "code") {
          return <CodeBlock key={i} content={block.content} />;
        }
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List
              key={i}
              className={cn(
                "my-0.5 pl-6 marker:text-fog",
                block.ordered ? "list-decimal" : "list-disc"
              )}
            >
              {block.items.map((ops, j) => (
                <li key={j}>{renderOps(ops)}</li>
              ))}
            </List>
          );
        }
        return (
          <div key={i} className="min-h-[1.4375rem]">
            {renderOps(block.ops)}
          </div>
        );
      })}
    </div>
  );
}
