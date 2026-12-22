"use client";

import { ReactNode } from "react";
import { ConvexProvider, ConvexReactClient } from "convex/react";

const url = process.env.NEXT_PUBLIC_CONVEX_URL;
const convex =
  url && !url.includes("your-project-name") ? new ConvexReactClient(url) : null;

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  if (!convex) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
        <h1 className="text-2xl font-bold tracking-[-0.02em]">
          UpFilo is not connected to a database
        </h1>
        <p className="mt-2 text-body text-fog">
          Run <code className="font-semibold text-ink">npx convex dev</code>, set{" "}
          <code className="font-semibold text-ink">NEXT_PUBLIC_CONVEX_URL</code>{" "}
          in <code className="font-semibold text-ink">.env.local</code> and
          restart the app. The README has the full steps.
        </p>
      </main>
    );
  }
  return <ConvexProvider client={convex}>{children}</ConvexProvider>;
}
