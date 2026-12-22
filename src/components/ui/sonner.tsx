"use client";

import { useTheme } from "next-themes";
import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

// Top centre: the composer owns the bottom of the screen.
export const Toaster = (props: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      position="top-center"
      toastOptions={{
        classNames: {
          toast:
            "!rounded-lg !border-0 !bg-raised !font-sans !text-ink !shadow-pop !ring-1 !ring-ink/10",
          description: "!text-fog",
          error: "[&_[data-icon]]:!text-danger-deep",
          success: "[&_[data-icon]]:!text-online",
        },
      }}
      {...props}
    />
  );
};
