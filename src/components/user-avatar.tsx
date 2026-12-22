import { getUserColor, getUserInitials } from "@/lib/user-colors";
import { cn } from "@/lib/utils";

const sizes = {
  xs: "h-5 w-5 rounded text-[0.5625rem]",
  sm: "h-7 w-7 rounded-md text-[0.6875rem]",
  md: "h-9 w-9 rounded-lg text-xs",
};

interface UserAvatarProps {
  name: string;
  size?: keyof typeof sizes;
  status?: "online" | "away" | "offline";
  /** Colour of the surface behind it, so the status dot looks cut out. */
  ring?: string;
  className?: string;
}

export function UserAvatar({
  name,
  size = "md",
  status,
  ring = "ring-paper",
  className,
}: UserAvatarProps) {
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <span
        aria-hidden
        className={cn(
          "inline-flex select-none items-center justify-center font-bold text-white",
          sizes[size]
        )}
        style={{ backgroundColor: getUserColor(name) }}
      >
        {getUserInitials(name)}
      </span>
      {status && status !== "offline" && (
        <span
          className={cn(
            "absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2",
            ring,
            status === "online" ? "bg-online" : "bg-away"
          )}
        >
          <span className="sr-only">{status}</span>
        </span>
      )}
    </span>
  );
}
