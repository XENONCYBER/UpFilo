"use client";

import { useEffect, useState } from "react";
import { useMutation } from "convex/react";
import { LinkIcon } from "lucide-react";
import { toast } from "sonner";

import { PanelHeader } from "./panel-header";
import { copyInviteLink } from "./sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toUserError } from "@/features/shared/api/user-error";
import { errorMessage } from "@/lib/format";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

interface WorkspaceSettingsProps {
  workspace: { _id: Id<"workspaces">; name: string; description?: string };
}

export function WorkspaceSettings({ workspace }: WorkspaceSettingsProps) {
  const update = useMutation(api.workspaces.update);
  const [name, setName] = useState(workspace.name);
  const [description, setDescription] = useState(workspace.description ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [link, setLink] = useState("");

  useEffect(() => {
    setLink(`${window.location.origin}${window.location.pathname}`);
  }, []);

  const isDirty =
    name.trim() !== workspace.name ||
    description.trim() !== (workspace.description ?? "");

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isDirty || !name.trim() || isSaving) return;
    setIsSaving(true);
    try {
      await update({
        id: workspace._id,
        name: name.trim(),
        description: description.trim(),
      });
      toast.success("Workspace updated");
    } catch (error) {
      toast.error(
        errorMessage(toUserError(error), "Your changes were not saved. Try again.")
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <PanelHeader title="Workspace settings" />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
        <div className="max-w-lg">
          <form onSubmit={save} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="workspace-name">Name</Label>
              <Input
                id="workspace-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
              />
              <p className="text-meta text-fog">
                Renaming keeps the link the same.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="workspace-description">Description</Label>
              <Input
                id="workspace-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What is this workspace for?"
                maxLength={200}
              />
            </div>
            <Button type="submit" disabled={!isDirty || !name.trim() || isSaving}>
              {isSaving ? "Saving…" : "Save changes"}
            </Button>
          </form>

          <section className="mt-10 border-t border-line pt-8">
            <h2 className="text-base font-bold">Invite people</h2>
            <p className="mt-1 text-sm text-fog">
              Anyone with this link can join and read every open channel.
            </p>
            <div className="mt-3 flex gap-2">
              <Input
                readOnly
                value={link}
                aria-label="Invite link"
                onFocus={(e) => e.target.select()}
              />
              <Button variant="outline" onClick={copyInviteLink}>
                <LinkIcon /> Copy
              </Button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
