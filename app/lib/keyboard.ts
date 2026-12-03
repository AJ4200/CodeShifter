"use client";

import { useEffect, useRef } from "react";

export function useActionShortcut(action: () => void, enabled = true) {
  const actionRef = useRef(action);
  actionRef.current = action;

  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key === "Enter" &&
        !event.repeat &&
        document.querySelector("dialog[open]") === null
      ) {
        event.preventDefault();
        actionRef.current();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled]);
}
