import { toast } from "sonner";

const BATCH = 100;

// Free storage after records were deleted. Never throws: the delete already
// happened, so a storage failure is only reported.
export async function cleanupStoredFiles(fileUrls: string[]): Promise<void> {
  let failed = 0;
  for (let i = 0; i < fileUrls.length; i += BATCH) {
    const batch = fileUrls.slice(i, i + BATCH);
    try {
      const response = await fetch("/api/deleteFiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileUrls: batch }),
        keepalive: true,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      failed += (await response.json()).failed ?? 0;
    } catch (error) {
      console.error("File cleanup failed:", error);
      failed += batch.length;
    }
  }
  if (failed > 0) {
    toast.warning(
      `${failed} file${failed === 1 ? "" : "s"} could not be removed from storage.`
    );
  }
}
