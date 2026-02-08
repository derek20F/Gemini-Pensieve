import { useEffect } from "react";
import { useTheme } from "next-themes";
import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  // Neutralize the Sonner container so it can never steal focus (F8, caret browsing, etc.)
  useEffect(() => {
    const neutralize = () => {
      const el = document.querySelector<HTMLElement>("[data-sonner-toaster]");
      if (el) {
        el.removeAttribute("tabindex");
        el.removeAttribute("tabIndex");
        el.setAttribute("aria-hidden", "true");
      }
    };

    // Run immediately and also observe for re-renders
    neutralize();
    const observer = new MutationObserver(neutralize);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["tabindex"] });

    // Also block F8 key at document level
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F8") {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener("keydown", handleKeyDown, true); // capture phase

    return () => {
      observer.disconnect();
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, []);

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      closeButton
      hotkey={[]}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
