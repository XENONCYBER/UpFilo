"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useCreateWorkspace } from "@/features/workspaces/api/use-create-workspaces";
import { useDeleteWorkspace } from "@/features/workspaces/api/use-delete-workspace";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LogoIcon } from "@/components/logo";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ArrowRight,
  Moon,
  Sun,
  Hash,
  Users,
  FolderOpen,
  Trash2,
  Search,
  Plus,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Id } from "../../../convex/_generated/dataModel";

export default function LandingPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { mutate: createWorkspace, isPending } = useCreateWorkspace();
  const { mutate: deleteWorkspace, isPending: isDeleting } =
    useDeleteWorkspace();
  const [workspaceName, setWorkspaceName] = useState("");
  const [joinWorkspaceId, setJoinWorkspaceId] = useState("");
  const [mounted, setMounted] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [finalConfirmDialogOpen, setFinalConfirmDialogOpen] = useState(false);
  const [workspaceToDelete, setWorkspaceToDelete] = useState<{
    id: Id<"workspaces">;
    name: string;
  } | null>(null);
  const [deleteConfirmationName, setDeleteConfirmationName] = useState("");

  const workspaces = useQuery(api.workspaces.get);

  useEffect(() => {
    setMounted(true);
  }, []);

  const generateCustomId = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  };

  const handleJoinWorkspace = () => {
    if (!joinWorkspaceId.trim()) {
      toast.error("Enter a workspace ID or name first");
      return;
    }
    const customId = generateCustomId(joinWorkspaceId);
    router.push(`/${customId}`);
  };

  const handleDeleteWorkspace = () => {
    if (!workspaceToDelete) return;
    deleteWorkspace(
      { id: workspaceToDelete.id },
      {
        onSuccess: (data) => {
          toast.success(`Deleted "${workspaceToDelete.name}"`, {
            description: data
              ? `${data.deletedChannels} channels and ${data.fileUrls.length} files removed.`
              : undefined,
          });
          setFinalConfirmDialogOpen(false);
          setDeleteDialogOpen(false);
          setWorkspaceToDelete(null);
          setDeleteConfirmationName("");
        },
        onError: () => {
          toast.error("Could not delete the workspace. Try again.");
          setFinalConfirmDialogOpen(false);
        },
      }
    );
  };

  const handleCreateWorkspace = () => {
    if (!workspaceName.trim()) {
      toast.error("Give your workspace a name first");
      return;
    }
    const customId = generateCustomId(workspaceName);
    createWorkspace(
      { name: workspaceName },
      {
        onSuccess: () => {
          toast.success("Workspace created");
          router.push(`/${customId}`);
        },
        onError: () => {
          toast.error("Could not create the workspace. Try again.");
        },
      }
    );
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Top bar */}
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <LogoIcon size={26} />
            <span className="text-[17px] font-semibold tracking-tight">
              UpFilo
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-fog sm:block">
              Team chat with files built in
            </span>
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="rounded-lg border border-line p-2 text-fog hover:bg-wash hover:text-ink"
              aria-label="Toggle theme"
            >
              {mounted ? (
                theme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )
              ) : (
                <div className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-20">
        {/* Hero — left aligned, one idea, real preview */}
        <section className="grid gap-10 py-12 md:grid-cols-[1.1fr_0.9fr] md:items-center md:py-16">
          <div>
            <h1 className="font-display max-w-[22ch] text-4xl font-semibold leading-[1.08] tracking-tight md:text-[48px]">
              A quieter place for your team to talk and share files
            </h1>
            <p className="mt-4 max-w-[52ch] text-[17px] leading-relaxed text-fog">
              UpFilo gives every project its own workspace with channels,
              instant messages, and file sharing. No accounts, no setup
              ceremony. Name it, share the link, start talking.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                onClick={() =>
                  document
                    .getElementById("start")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
                className="h-11 px-5"
              >
                Start a workspace
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  document
                    .getElementById("workspaces")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
                className="h-11 px-5"
              >
                <Search className="h-4 w-4" />
                Find a workspace
              </Button>
            </div>
            <dl className="mt-8 flex flex-wrap gap-x-6 gap-y-4 border-t border-line pt-5 sm:gap-8">
              <div>
                <dt className="text-sm text-fog">Setup time</dt>
                <dd className="mt-0.5 text-lg font-semibold">Under a minute</dd>
              </div>
              <div>
                <dt className="text-sm text-fog">Sign up</dt>
                <dd className="mt-0.5 text-lg font-semibold">Not required</dd>
              </div>
              <div>
                <dt className="text-sm text-fog">File limit</dt>
                <dd className="mt-0.5 text-lg font-semibold">100 MB each</dd>
              </div>
            </dl>
          </div>

          {/* Honest preview, no floating decorations */}
          <div className="rounded-[14px] border border-line bg-paper shadow-card">
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-brand-ink">
                <Hash className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight">
                  Design team
                </p>
                <p className="text-[13px] text-fog">12 members, 5 here now</p>
              </div>
            </div>
            <div className="space-y-4 px-4 py-4">
              <div className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-[13px] font-semibold text-ink">
                  M
                </div>
                <div>
                  <p className="text-[13px]">
                    <span className="font-semibold">Mara</span>{" "}
                    <span className="text-fog">10:24</span>
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed">
                    Mockups for the new dashboard are in the gallery.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-wash text-[13px] font-semibold text-ink">
                  J
                </div>
                <div>
                  <p className="text-[13px]">
                    <span className="font-semibold">Jonas</span>{" "}
                    <span className="text-fog">10:26</span>
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed">
                    Reviewed. Left two notes on the sidebar spacing.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-[10px] border border-line bg-wash px-3 py-2.5">
                <FolderOpen className="h-4 w-4 shrink-0 text-brand-deep" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    design-system-v2.fig
                  </p>
                  <p className="text-[13px] text-fog">4.2 MB, shared by Mara</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Workspaces — tiles */}
        <section id="workspaces" className="border-t border-line pt-10">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-xl font-semibold tracking-tight">
              Your workspaces
            </h2>
            <p className="text-sm text-fog">
              {workspaces === undefined
                ? "Loading"
                : `${workspaces?.length ?? 0} total`}
            </p>
          </div>

          <div className="mt-4">
            {workspaces === undefined && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[...Array(3)].map((_, i) => (
                  <div
                    key={i}
                    className="h-32 animate-pulse rounded-[14px] border border-line bg-wash"
                  />
                ))}
              </div>
            )}
            {workspaces && workspaces.length === 0 && (
              <div className="rounded-[14px] border border-dashed border-line px-4 py-10 text-center">
                <p className="font-display text-lg font-semibold">
                  No workspaces yet
                </p>
                <p className="mx-auto mt-1 max-w-[46ch] text-sm text-fog">
                  Create your first one below. It takes about 20 seconds,
                  then share the link with your team.
                </p>
              </div>
            )}
            {workspaces && workspaces.length > 0 && (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {workspaces.map(
                  (w: {
                    _id: Id<"workspaces">;
                    customId: string;
                    name: string;
                  }) => (
                    <li key={w._id} className="group relative">
                      <Link
                        href={`/${w.customId}`}
                        className="flex h-full min-h-[8.5rem] flex-col rounded-[14px] border border-line bg-paper p-4 hover:border-brand"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-display flex h-10 w-10 items-center justify-center rounded-[10px] bg-brand-soft text-lg font-semibold text-ink">
                            {w.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="rounded-md px-2 py-1 text-[13px] font-medium text-brand-deep opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
                            Open
                          </span>
                        </div>
                        <span className="mt-auto block truncate pt-3 text-[15px] font-semibold text-ink">
                          {w.name}
                        </span>
                        <span className="block truncate text-[13px] text-fog">
                          /{w.customId}
                        </span>
                      </Link>
                      <button
                        onClick={() => {
                          setWorkspaceToDelete({ id: w._id, name: w.name });
                          setDeleteDialogOpen(true);
                        }}
                        className="absolute bottom-3 right-3 rounded-lg border border-line bg-paper p-1.5 text-fog opacity-0 hover:text-destructive group-hover:opacity-100 focus:opacity-100"
                        aria-label={`Delete ${w.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  )
                )}
              </ul>
            )}
          </div>
        </section>

        {/* Start — two simple panels */}
        <section id="start" className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="rounded-[14px] border border-line p-5">
            <h3 className="font-semibold tracking-tight">Create a workspace</h3>
            <p className="mt-1 text-sm text-fog">
              Pick a name. We handle channels and invites.
            </p>
            <div className="mt-4 space-y-3">
              <Input
                placeholder="e.g. Weekend project"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreateWorkspace();
                }}
                disabled={isPending}
                className="h-11"
              />
              <Button
                onClick={handleCreateWorkspace}
                disabled={isPending || !workspaceName.trim()}
                className="h-11 w-full"
              >
                <Plus className="h-4 w-4" />
                {isPending ? "Creating" : "Create workspace"}
              </Button>
            </div>
          </div>

          <div className="rounded-[14px] border border-line p-5">
            <h3 className="font-semibold tracking-tight">
              Join an existing one
            </h3>
            <p className="mt-1 text-sm text-fog">
              Ask a teammate for the workspace name or link.
            </p>
            <div className="mt-4 space-y-3">
              <Input
                placeholder="e.g. design-team"
                value={joinWorkspaceId}
                onChange={(e) => setJoinWorkspaceId(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleJoinWorkspace();
                }}
                className="h-11"
              />
              <Button
                variant="outline"
                onClick={handleJoinWorkspace}
                disabled={!joinWorkspaceId.trim()}
                className="h-11 w-full"
              >
                <Users className="h-4 w-4" />
                Join workspace
              </Button>
            </div>
          </div>
        </section>

        <p className="mt-8 border-t border-line pt-5 text-center text-sm text-fog">
          Free to start. No sign up. Messages and files stay in your workspace.
        </p>
      </main>

      <AlertDialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          setDeleteDialogOpen(open);
          if (!open) setDeleteConfirmationName("");
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this workspace?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div>
                <p>
                  This removes “{workspaceToDelete?.name}” with all its
                  channels, messages, and files. This cannot be undone.
                </p>
                <div className="mt-4 space-y-2">
                  <label className="text-sm font-medium text-ink">
                    Type “{workspaceToDelete?.name}” to confirm
                  </label>
                  <Input
                    value={deleteConfirmationName}
                    onChange={(e) => setDeleteConfirmationName(e.target.value)}
                    placeholder="Workspace name"
                    className="h-10"
                  />
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setDeleteConfirmationName("");
                setWorkspaceToDelete(null);
              }}
            >
              Keep it
            </AlertDialogCancel>
            <Button
              onClick={() => {
                setDeleteDialogOpen(false);
                setFinalConfirmDialogOpen(true);
              }}
              disabled={deleteConfirmationName !== workspaceToDelete?.name}
              variant="destructive"
            >
              Continue
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={finalConfirmDialogOpen}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setFinalConfirmDialogOpen(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Last check</AlertDialogTitle>
            <AlertDialogDescription>
              You are about to permanently delete “
              {workspaceToDelete?.name}”. Everything in it will be gone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={isDeleting}
              onClick={() => {
                setFinalConfirmDialogOpen(false);
                setDeleteDialogOpen(true);
              }}
            >
              Go back
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteWorkspace}
              disabled={isDeleting}
              className="rounded-[10px] bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
            >
              {isDeleting ? "Deleting" : "Yes, delete it"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
