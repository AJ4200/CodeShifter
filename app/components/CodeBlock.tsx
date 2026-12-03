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
  LuDownload,
  LuMaximize2,
  LuMinimize,
  LuPanelTopOpen,
  LuX,
} from "react-icons/lu";
import { copyToClipboard } from "../utils/copy";
import { toast } from "sonner";
import { codeSyntax } from "../lib/code-syntax";
import { codeFileExtension, validateCodeOutput } from "../lib/code-validation";
import { useAppTheme } from "../lib/use-app-theme";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";

interface Props {
  code: string;
  editable?: boolean;
  onChange?: (value: string) => void;
  language?: string;
  onPaste?: (value: string) => void;
  showValidation?: boolean;
  maxLength?: number;
}

export const CodeBlock: FC<Props> = ({
  code,
  editable = false,
  onChange = () => {},
  language,
  onPaste,
  showValidation = false,
  maxLength = 12000,
}) => {
  const theme = useAppTheme();
  const [copyState, setCopyState] = useState<"idle" | "success" | "error">(
    "idle",
  );
  const [detached, setDetached] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [position, setPosition] = useState({ x: 16, y: 16 });
  const [windowSize, setWindowSize] = useState({ width: 760, height: 520 });
  const windowRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const resizeDrag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    width: number;
    height: number;
  } | null>(null);
  const hasPhpTags = language === "PHP" && code.includes("<?");
  const validation = useMemo(() => validateCodeOutput(code), [code]);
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
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      if (maximized) setMaximized(false);
      else {
        drag.current = null;
        setDetached(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [detached, maximized]);

  useEffect(() => {
    if (!detached) return;
    const handleResize = () => {
      setWindowSize((current) => ({
        width: Math.min(current.width, Math.max(240, window.innerWidth - 16)),
        height: Math.min(current.height, Math.max(200, window.innerHeight - 16)),
      }));
      setPosition((current) => ({
        x: Math.min(current.x, Math.max(8, window.innerWidth - 80)),
        y: Math.min(current.y, Math.max(8, window.innerHeight - 56)),
      }));
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [detached]);

  const handleCopy = async () => {
    const ok = await copyToClipboard(code);
    setCopyState(ok ? "success" : "error");
  };

  const handleDownload = () => {
    const url = URL.createObjectURL(new Blob([code], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `codeshifter-code.${codeFileExtension(language)}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const detach = (fullScreen = false) => {
    const width = Math.min(760, window.innerWidth - 32);
    const height = Math.min(520, window.innerHeight - 32);
    setWindowSize({ width, height });
    setPosition({
      x: Math.max(16, (window.innerWidth - width) / 2),
      y: Math.max(16, (window.innerHeight - height) / 2),
    });
    setDetached(true);
    setMaximized(fullScreen);
  };

  const dock = () => {
    setMaximized(false);
    setDetached(false);
    drag.current = null;
    resizeDrag.current = null;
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

  const startResizing = (event: PointerEvent<HTMLDivElement>) => {
    if (maximized) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizeDrag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      width: windowSize.width,
      height: windowSize.height,
    };
  };

  const resizeWindow = (event: PointerEvent<HTMLDivElement>) => {
    const current = resizeDrag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const maxWidth = Math.max(240, window.innerWidth - position.x - 8);
    const maxHeight = Math.max(200, window.innerHeight - position.y - 8);
    setWindowSize({
      width: Math.min(maxWidth, Math.max(Math.min(280, maxWidth), current.width + event.clientX - current.startX)),
      height: Math.min(maxHeight, Math.max(Math.min(240, maxHeight), current.height + event.clientY - current.startY)),
    });
  };

  const stopResizing = (event: PointerEvent<HTMLDivElement>) => {
    if (resizeDrag.current?.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    resizeDrag.current = null;
  };

  const editor = (
    <div
      ref={windowRef}
      className={cn(
        "flex flex-col overflow-hidden border border-border/60 bg-background/95 shadow-2xl backdrop-blur-xl",
        detached
          ? "fixed z-[100] rounded-2xl shadow-black/40"
          : "relative flex-1 rounded-2xl shadow-sm",
        maximized && "rounded-none",
      )}
      style={
        detached
          ? maximized
            ? { inset: 8, width: "calc(100vw - 16px)", height: "calc(100dvh - 16px)" }
            : {
                left: position.x,
                top: position.y,
                width: windowSize.width,
                height: windowSize.height,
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
        <div className="flex items-center gap-0.5" aria-label="Editor window controls">
          <button
            type="button"
            onClick={dock}
            disabled={!detached}
            aria-label="Dock editor back in its card"
            title={detached ? "Dock editor" : "Editor is docked"}
            className="flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default sm:h-7 sm:w-7"
          >
            <span className={cn("flex h-7 w-7 items-center justify-center rounded-full bg-red-500/75 text-red-950 transition sm:h-5 sm:w-5", detached && "hover:bg-red-400")}>
              <LuPanelTopOpen size={11} aria-hidden="true" />
            </span>
          </button>
          <button
            type="button"
            onClick={() => detach()}
            disabled={detached}
            aria-label="Detach editor from its card"
            title={detached ? "Editor is detached" : "Detach editor"}
            className="flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default sm:h-7 sm:w-7"
          >
            <span className={cn("flex h-7 w-7 items-center justify-center rounded-full bg-yellow-500/75 text-yellow-950 transition sm:h-5 sm:w-5", !detached && "hover:bg-yellow-400")}>
              <LuExternalLink size={11} aria-hidden="true" />
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (detached) setMaximized((value) => !value);
              else detach(true);
            }}
            aria-label={maximized ? "Minimize editor full screen" : "Open editor full screen"}
            title={maximized ? "Minimize full screen (Esc)" : "Full screen"}
            className="flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-7 sm:w-7"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-green-500/75 text-green-950 transition hover:bg-green-400 sm:h-5 sm:w-5">
              {maximized ? <LuMinimize size={12} aria-hidden="true" /> : <LuMaximize2 size={11} aria-hidden="true" />}
            </span>
          </button>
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
          <Button
            type="button"
            onClick={handleDownload}
            disabled={!code.trim()}
            aria-label="Download code"
            title="Download code"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs text-muted-foreground"
          >
            <LuDownload size={12} />
            Download
          </Button>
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
            if (editable && value.length > maxLength) {
              toast.error(`Code is limited to ${maxLength.toLocaleString()} characters.`);
              return;
            }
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
      {(editable || showValidation) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/20 px-3 py-1.5 text-[10px]">
          {editable ? (
            <span className={cn(code.length >= maxLength ? "text-destructive" : "text-muted-foreground")}>
              {code.length.toLocaleString()} / {maxLength.toLocaleString()} characters
            </span>
          ) : (
            <span className={validation.passed ? "text-emerald-400" : "text-amber-400"} title="This is a basic text check, not compilation or testing.">
              {validation.passed ? "Basic checks passed" : validation.message}
            </span>
          )}
          {showValidation && <span className="text-muted-foreground">Review, compile, and test before use</span>}
        </div>
      )}
      {detached && !maximized && (
        <div
          onPointerDown={startResizing}
          onPointerMove={resizeWindow}
          onPointerUp={stopResizing}
          onPointerCancel={stopResizing}
          role="presentation"
          aria-hidden="true"
          className="absolute bottom-0 right-0 z-10 flex h-11 w-11 touch-none cursor-nwse-resize items-end justify-end p-2 text-muted-foreground"
        >
          <span className="h-3 w-3 border-b-2 border-r-2 border-current opacity-70" />
        </div>
      )}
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
