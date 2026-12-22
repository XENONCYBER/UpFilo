"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTheme } from "next-themes";
import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import tsx from "react-syntax-highlighter/dist/esm/languages/prism/tsx";
import oneDark from "react-syntax-highlighter/dist/esm/styles/prism/one-dark";
import oneLight from "react-syntax-highlighter/dist/esm/styles/prism/one-light";
import { toast } from "sonner";

SyntaxHighlighter.registerLanguage("tsx", tsx);

export default function CodeBlock({ content }: { content: string }) {
  const [copied, setCopied] = useState(false);
  const { resolvedTheme } = useTheme();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copying is blocked by your browser.");
    }
  };

  return (
    <div className="group/code relative my-1.5 overflow-hidden rounded-lg bg-wash">
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : "Copy code"}
        className="icon-btn absolute right-1.5 top-1.5 bg-wash hover:bg-paper"
      >
        {copied ? (
          <Check className="h-4 w-4 text-online" />
        ) : (
          <Copy className="h-4 w-4" />
        )}
      </button>
      <SyntaxHighlighter
        language="tsx"
        style={resolvedTheme === "dark" ? oneDark : oneLight}
        customStyle={{
          margin: 0,
          padding: "0.75rem 3rem 0.75rem 0.875rem",
          background: "transparent",
          fontSize: "0.8125rem",
          lineHeight: 1.55,
        }}
        codeTagProps={{ style: { background: "transparent" } }}
      >
        {content}
      </SyntaxHighlighter>
    </div>
  );
}
