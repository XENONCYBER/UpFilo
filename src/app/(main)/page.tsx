"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery } from "convex/react";
import { ArrowRight, Hash, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { FileGlyph } from "@/components/files/file-glyph";
import { LogoIcon } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/user-avatar";
import { useCreateWorkspace } from "@/features/workspaces/api/use-create-workspaces";
import { useDeleteWorkspace } from "@/features/workspaces/api/use-delete-workspace";
import { errorMessage, toWorkspaceSlug } from "@/lib/format";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";

interface WorkspaceSummary {
  _id: Id<"workspaces">;
  customId: string;
  name: string;
  description?: string;
}

export default function LandingPage() {
  return (
    <div className="min-h-dvh overflow-x-clip bg-paper">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <span className="flex items-center gap-2.5 text-lg font-bold tracking-[-0.02em]">
          <LogoIcon size={28} />
          UpFilo
        </span>
        <ThemeToggle />
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-14 px-4 pb-16 pt-10 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:pb-24">
          <div>
            <h1 className="max-w-[13ch] text-[2.75rem] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-6xl">
              Send the file. Keep the thread.
            </h1>
            <p className="mt-5 max-w-[46ch] text-pretty text-lg leading-relaxed text-fog">
              UpFilo is team chat built around files. Name a workspace, share
              its link, and everyone can talk and upload. No accounts.
            </p>
            <CreateWorkspace />
          </div>
          <ExampleChannel />
        </section>

        <WorkspaceDirectory />
      </main>
    </div>
  );
}

function CreateWorkspace() {
  const router = useRouter();
  const { mutate: createWorkspace, isPending } = useCreateWorkspace();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [host, setHost] = useState("");
  const slug = toWorkspaceSlug(name);

  useEffect(() => setHost(window.location.host), []);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || isPending) return;
    setError(null);
    createWorkspace(
      { name: name.trim() },
      {
        onSuccess: (created) => {
          // The server picks the final address when the obvious one is taken.
          if (created?.customId) router.push(`/${created.customId}`);
        },
        onError: (e) =>
          setError(
            errorMessage(e, "The workspace was not created. Try again.")
          ),
      }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="mt-8 max-w-lg">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          placeholder="Name your workspace"
          aria-label="Workspace name"
          aria-invalid={error !== null}
          aria-describedby="workspace-name-hint"
          maxLength={60}
          autoComplete="off"
          className="h-12 px-4 text-base sm:text-base"
        />
        <Button type="submit" size="lg" disabled={isPending || !name.trim()}>
          {isPending ? "Creating…" : "Create workspace"}
        </Button>
      </div>
      <p
        id="workspace-name-hint"
        className={`mt-2.5 min-h-5 text-sm [overflow-wrap:anywhere] ${error ? "text-danger-deep" : "text-fog"}`}
      >
        {error ??
          (slug ? (
            <>
              Your link will be{" "}
              <span className="font-semibold text-ink">
                {host}/{slug}
              </span>
            </>
          ) : (
            "Free, with files up to 100 MB each."
          ))}
      </p>
    </form>
  );
}

/** A made-up conversation, drawn with the same parts the app uses. */
function ExampleChannel() {
  return (
    <figure
      aria-label="Example of a channel in UpFilo"
      className="rounded-2xl bg-shell p-2.5 sm:p-3 lg:max-2xl:mr-[calc(min(0px,(72rem-100vw)/2)-1.5rem)] lg:max-2xl:rounded-r-none lg:max-2xl:pr-0"
    >
      <div className="overflow-hidden rounded-xl border border-line bg-paper lg:max-2xl:rounded-r-none lg:max-2xl:border-r-0">
        <div className="flex h-12 items-center gap-1.5 border-b border-line px-4 text-[0.9375rem] font-bold">
          <Hash className="h-4 w-4 text-fog" />
          launch-week
        </div>
        <div className="space-y-5 px-4 py-5">
          <ExampleMessage name="Mara" time="10:24">
            <p>Final cuts are in. The poster still needs a legal line.</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <ExampleFile name="poster-a2.pdf" size="8.1 MB" />
              <ExampleFile name="teaser.mp4" size="64 MB" />
            </div>
          </ExampleMessage>
          <ExampleMessage name="Priya" time="10:31">
            <p>
              On it.{" "}
              <span className="rounded bg-brand-soft px-1 py-px font-semibold text-brand-deep">
                @Mara
              </span>{" "}
              is the wordmark in this zip the current one?
            </p>
            <div className="mt-2.5">
              <ExampleFile name="brand-kit.zip" size="22 MB" />
            </div>
          </ExampleMessage>
          <ExampleMessage name="Mara" time="10:32">
            <p>Yes, use that one everywhere.</p>
          </ExampleMessage>
        </div>
        <div className="mx-3 mb-3 rounded-xl border border-line">
          <div className="p-3 pb-2">
            <div className="relative flex w-60 max-w-full items-center gap-2.5 overflow-hidden rounded-lg bg-wash p-2">
              <FileGlyph name="press-shots.jpg" size={40} />
              <div className="min-w-0">
                <p className="truncate text-meta font-semibold">
                  press-shots.jpg
                </p>
                <p className="text-xs text-fog">68% of 12 MB</p>
              </div>
              <span className="absolute inset-x-0 bottom-0 h-[3px] origin-left scale-x-[0.68] bg-brand" />
            </div>
          </div>
          <p className="px-3.5 pb-3 text-sm text-fog">Message launch-week</p>
        </div>
      </div>
    </figure>
  );
}

function ExampleMessage({
  name,
  time,
  children,
}: {
  name: string;
  time: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <UserAvatar name={name} />
      <div className="min-w-0 text-body">
        <p className="flex items-baseline gap-2 leading-5">
          <span className="font-bold">{name}</span>
          <span className="text-xs text-fog">{time}</span>
        </p>
        {children}
      </div>
    </div>
  );
}

function ExampleFile({ name, size }: { name: string; size: string }) {
  return (
    <span className="inline-flex items-center gap-3 rounded-lg border border-line py-2.5 pl-3 pr-5">
      <FileGlyph name={name} size={38} />
      <span>
        <span className="block text-sm font-semibold leading-5">{name}</span>
        <span className="block text-meta text-fog">{size}</span>
      </span>
    </span>
  );
}

function WorkspaceDirectory() {
  const router = useRouter();
  const workspaces = useQuery(api.workspaces.get) as
    | WorkspaceSummary[]
    | undefined;
  const { mutate: deleteWorkspace, isPending: isDeleting } =
    useDeleteWorkspace();
  const [query, setQuery] = useState("");
  const [toDelete, setToDelete] = useState<WorkspaceSummary | null>(null);

  const needle = query.trim().toLowerCase();
  // People paste whole invite links here, not just names.
  const pasted = needle.replace(/^https?:\/\/[^/]+\//, "").split(/[?#/]/)[0];
  const matches = (workspaces ?? []).filter(
    (w) =>
      !needle ||
      w.name.toLowerCase().includes(needle) ||
      (pasted !== "" && w.customId.includes(pasted))
  );

  return (
    <section
      aria-labelledby="workspaces-title"
      className="border-t border-line bg-shell"
    >
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="workspaces-title"
              className="text-3xl font-extrabold tracking-[-0.025em]"
            >
              Join a workspace
            </h2>
            <p className="mt-2 max-w-[52ch] text-body text-fog">
              Every workspace on this server is listed here and open to anyone.
            </p>
          </div>
          <form
            className="relative sm:w-80"
            onSubmit={(event) => {
              event.preventDefault();
              if (needle && matches[0]) router.push(`/${matches[0].customId}`);
            }}
          >
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fog" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name or invite link"
              aria-label="Find a workspace"
              className="h-11 pl-10 sm:h-11"
            />
          </form>
        </div>

        <div className="mt-8">
          {workspaces === undefined ? (
            <div className="space-y-px overflow-hidden rounded-xl border border-line bg-paper">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex h-16 items-center gap-4 px-4">
                  <div className="skeleton h-9 w-9" />
                  <div className="skeleton h-4 w-44" />
                </div>
              ))}
            </div>
          ) : matches.length === 0 ? (
            <p className="rounded-xl border border-line bg-paper px-5 py-8 text-body text-fog">
              {workspaces.length === 0
                ? "No workspaces yet. Name one above and it shows up here."
                : `Nothing matches “${query.trim()}”. Check the spelling, or create it above.`}
            </p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
              {matches.map((workspace) => (
                <li
                  key={workspace._id}
                  className="group flex items-center pr-3 transition-colors focus-within:bg-wash hover:bg-wash"
                >
                  <Link
                    href={`/${workspace.customId}`}
                    className="flex min-h-16 min-w-0 flex-1 items-center gap-4 px-4 py-3 -outline-offset-2"
                  >
                    <UserAvatar name={workspace.name} />
                    <span className="min-w-0 sm:w-72">
                      <span className="block truncate text-[0.9375rem] font-bold">
                        {workspace.name}
                      </span>
                      <span className="block truncate text-meta text-fog">
                        /{workspace.customId}
                      </span>
                    </span>
                    <span className="hidden min-w-0 flex-1 truncate text-sm text-fog sm:block">
                      {workspace.description}
                    </span>
                    <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-fog transition-transform group-hover:translate-x-0.5 group-hover:text-brand-deep" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setToDelete(workspace)}
                    className="icon-btn hover:!bg-danger-soft hover:!text-danger-deep"
                    aria-label={`Delete ${workspace.name}`}
                    title="Delete workspace"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete ${toDelete?.name ?? "workspace"}?`}
        description="Every channel, message and file in it will be removed for everyone. This can't be undone."
        typeToConfirm={toDelete?.name}
        confirmLabel="Delete workspace"
        isPending={isDeleting}
        onConfirm={() => {
          if (!toDelete) return;
          deleteWorkspace(
            { id: toDelete._id },
            {
              onSuccess: () => {
                toast.success(`Deleted ${toDelete.name}`);
                setToDelete(null);
              },
              onError: () =>
                toast.error("The workspace was not deleted. Try again."),
            }
          );
        }}
      />
    </section>
  );
}
