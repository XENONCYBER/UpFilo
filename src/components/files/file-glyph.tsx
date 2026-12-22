import { getFileKind } from "@/lib/upload";
import { cn } from "@/lib/utils";

const kindColor: Record<ReturnType<typeof getFileKind>, string> = {
  image: "text-kind-image",
  video: "text-kind-video",
  audio: "text-kind-audio",
  pdf: "text-kind-pdf",
  text: "text-kind-text",
  code: "text-kind-code",
  archive: "text-kind-archive",
  file: "text-kind-file",
};

const extensionOf = (name: string) => {
  const ext = name.includes(".") ? name.split(".").pop()! : "";
  return ext.length > 0 && ext.length <= 4 ? ext.toUpperCase() : "";
};

interface FileGlyphProps {
  name: string;
  type?: string;
  /** Height in px. The sheet keeps a 4:5 ratio. */
  size?: number;
  className?: string;
}

/** A sheet of paper with a turned corner, labelled and coloured by file kind. */
export function FileGlyph({ name, type, size = 40, className }: FileGlyphProps) {
  const label = extensionOf(name);

  return (
    <svg
      aria-hidden
      viewBox="0 0 32 40"
      height={size}
      width={size * 0.8}
      className={cn("shrink-0", kindColor[getFileKind(type, name)], className)}
    >
      <path
        d="M5 1h15.6L31 11.4V35a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4Z"
        fill="currentColor"
        fillOpacity="0.13"
        stroke="currentColor"
        strokeOpacity="0.5"
        strokeWidth="1.25"
      />
      <path
        d="M20.6 1v6.4a4 4 0 0 0 4 4H31L20.6 1Z"
        fill="currentColor"
        fillOpacity="0.55"
      />
      {label ? (
        <text
          x="16"
          y="29.5"
          textAnchor="middle"
          fill="currentColor"
          fontWeight="800"
          fontSize={label.length > 3 ? 8.2 : 9.6}
          letterSpacing="-0.2"
        >
          {label}
        </text>
      ) : (
        <path
          d="M8 22h16M8 27h16M8 32h9"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
