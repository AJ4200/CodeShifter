"use client";

import { StreamLanguage } from "@codemirror/language";
import { go } from "@codemirror/legacy-modes/mode/go";
import { tokyoNight } from "@uiw/codemirror-theme-tokyo-night";
import CodeMirror from "@uiw/react-codemirror";
import { FC, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  LuCheck,
  LuCopy,
  LuExternalLink,
  LuMaximize2,
  LuMinimize2,
  LuPanelTopOpen,
  LuX,
} from "react-icons/lu";
import { copyToClipboard } from "../utils/copy";
import { codeSyntax } from "../lib/code-syntax";
import { useAppTheme } from "../lib/use-app-theme";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";

interface Props {
  code: string;
  editable?: boolean;
  onChange?: (value: string) => void;
  language?: string;
  onPaste?: (value: string) => void;
}

export const CodeBlock: FC<Props> = ({
  code,
  editable = false,
  onChange = () => {},
  language,
  onPaste,
}) => {
  const theme = useAppTheme();
  const [copyState, setCopyState] = useState<"idle" | "success" | "error">(
    "idle",
  );
  const [detached, setDetached] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [position, setPosition] = useState({ x: 16, y: 16 });
  const windowRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const hasPhpTags = language === "PHP" && code.includes("<?");
  const extensions = useMemo(
    () => language === undefined ? [StreamLanguage.define(go)] : codeSyntax(language, hasPhpTags),
    [language, hasPhpTags],
  );

  useEffect(() => {
    if (copyState !== "idle") {
      const t = setTimeout(() => setCopyState("idle"), 2000);
      return () => clearTimeout(t);
    }
  }, [copyState]);

  useEffect(() => {
    if (!detached) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && maximized) {
        event.preventDefault();
        setMaximized(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [detached, maximized]);

  const handleCopy = async () => {
    const ok = await copyToClipboard(code);
    setCopyState(ok ? "success" : "error");
  };

  const detach = () => {
    const width = Math.min(760, window.innerWidth - 32);
    const height = Math.min(520, window.innerHeight - 32);
    setPosition({
      x: Math.max(16, (window.innerWidth - width) / 2),
      y: Math.max(16, (window.innerHeight - height) / 2),
    });
    setDetached(true);
  };

  const dock = () => {
    setMaximized(false);
    setDetached(false);
    drag.current = null;
  };

  const startDragging = (event: PointerEvent<HTMLDivElement>) => {
    if (maximized || (event.target instanceof Element && event.target.closest("button"))) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: position.x,
      originY: position.y,
    };
  };

  const moveWindow = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId || maximized) return;
    const bounds = windowRef.current?.getBoundingClientRect();
    const width = bounds?.width ?? 320;
    const height = bounds?.height ?? 240;
    const maxX = Math.max(8, window.innerWidth - width - 8);
    const maxY = Math.max(8, window.innerHeight - Math.min(height, 72) - 8);
    setPosition({
      x: Math.min(maxX, Math.max(8, current.originX + event.clientX - current.startX)),
      y: Math.min(maxY, Math.max(8, current.originY + event.clientY - current.startY)),
    });
  };

  const stopDragging = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    drag.current = null;
  };

  const editor = (
    <div
      ref={windowRef}
      className={cn(
        "flex flex-col overflow-hidden border border-border/60 bg-background/95 shadow-2xl backdrop-blur-xl",
        detached
          ? "fixed z-[100] min-h-[240px] min-w-[280px] resize rounded-2xl shadow-black/40"
          : "relative flex-1 rounded-2xl shadow-sm",
        maximized && "resize-none rounded-none",
      )}
      style={
        detached
          ? maximized
            ? { inset: 8, width: "calc(100vw - 16px)", height: "calc(100dvh - 16px)" }
            : {
                left: position.x,
                top: position.y,
                width: Math.min(760, window.innerWidth - 32),
                height: Math.min(520, window.innerHeight - 32),
                maxWidth: "calc(100vw - 16px)",
                maxHeight: "calc(100dvh - 16px)",
              }
          : undefined
      }
    >
      <div
        className={cn(
          "flex items-center justify-between border-b border-border/60 bg-muted/40 px-3 py-2",
          detached && !maximized && "touch-none cursor-grab select-none active:cursor-grabbing",
        )}
        onPointerDown={detached ? startDragging : undefined}
        onPointerMove={detached ? moveWindow : undefined}
        onPointerUp={detached ? stopDragging : undefined}
        onPointerCancel={detached ? stopDragging : undefined}
      >
        <div className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-green-500/70" />
        </div>
        <div className="flex items-center gap-1">
          <Button
            onClick={handleCopy}
            aria-label="Copy code"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs text-muted-foreground"
          >
            {copyState === "success" ? (
              <>
                <LuCheck size={12} />
                Copied
              </>
            ) : copyState === "error" ? (
              <>
                <LuX size={12} />
                Failed
              </>
            ) : (
              <>
                <LuCopy size={12} />
                Copy
              </>
            )}
          </Button>
          {!detached && (
            <Button onClick={detach} aria-label="Open editor in a window" title="Detach editor" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground">
              <LuExternalLink size={14} />
            </Button>
          )}
          {detached && (
            <>
              <Button
                onClick={() => setMaximized((value) => !value)}
                aria-label={maximized ? "Restore editor window" : "Open editor full screen"}
                title={maximized ? "Restore window (Esc)" : "Full screen"}
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground"
              >
                {maximized ? <LuMinimize2 size={14} /> : <LuMaximize2 size={14} />}
              </Button>
              <Button onClick={dock} aria-label="Dock editor back in its card" title="Dock editor" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground">
                <LuPanelTopOpen size={14} />
              </Button>
            </>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <CodeMirror
          editable={editable}
          value={code}
          extensions={extensions}
          aria-label="Code editor"
          theme={theme === "dark" ? tokyoNight : "light"}
          onChange={(value, update) => {
            onChange(value);
            if (update.transactions.some((transaction) => transaction.isUserEvent("input.paste"))) {
              onPaste?.(value);
            }
          }}
          height={detached ? "100%" : "300px"}
          maxHeight={detached ? "100%" : "300px"}
          style={{ fontSize: "13px" }}
        />
      </div>
    </div>
  );

  if (!detached) return editor;

  return (
    <>
      <div className="flex min-h-[348px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/60 bg-background/40 p-6 text-center">
        <LuExternalLink className="text-muted-foreground" size={20} />
        <p className="text-sm font-medium">Editor is open in a separate window.</p>
        <p className="text-xs text-muted-foreground">Drag it by the title bar, resize its edges, or return it here.</p>
        <Button type="button" variant="outline" size="sm" onClick={dock}>
          Dock editor
        </Button>
      </div>
      {createPortal(editor, document.body)}
    </>
  );
};
