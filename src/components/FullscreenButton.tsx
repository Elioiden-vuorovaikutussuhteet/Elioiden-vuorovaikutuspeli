import { useEffect, useState, type RefObject } from "react";
import { Button } from "@mui/material";

interface FullscreenButtonProps {
  targetRef: RefObject<HTMLElement | null>;
}

export function FullscreenButton({ targetRef }: FullscreenButtonProps) {
  const [isFullscreen, setIsFullscreen] = useState(
    () =>
      typeof document !== "undefined" && Boolean(document.fullscreenElement),
  );

  const supported =
    typeof document !== "undefined" && Boolean(document.fullscreenEnabled);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  if (!supported) return null;

  async function toggle() {
    const el = targetRef.current;
    if (!el) return;

    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignored if fullscreen is blocked by browser policy or an iframe
    }
  }

  return (
    <Button
      variant="contained"
      size="small"
      onClick={toggle}
      aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
      sx={{
        position: "absolute",
        bottom: "calc(12px + env(safe-area-inset-bottom))",
        right: "calc(12px + env(safe-area-inset-right))",
        zIndex: 10,
      }}
    >
      {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
    </Button>
  );
}
