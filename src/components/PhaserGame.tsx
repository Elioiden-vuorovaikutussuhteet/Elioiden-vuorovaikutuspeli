import { useEffect, useRef } from "react";
import { createGame } from "../game/Game";
import { FullscreenButton } from "./FullscreenButton";

export function PhaserGame() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const game = createGame(containerRef.current);

    return () => {
      game.destroy(true);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        touchAction: "none",
      }}
    >
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
      <FullscreenButton targetRef={wrapperRef} />
    </div>
  );
}