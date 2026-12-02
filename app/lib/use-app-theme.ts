"use client";

import { useEffect, useState } from "react";

export type AppTheme = "light" | "dark";

export function useAppTheme(): AppTheme {
  const [theme, setTheme] = useState<AppTheme>("dark");

  useEffect(() => {
    const root = document.documentElement;
    const readTheme = () => setTheme(root.dataset.theme === "light" ? "light" : "dark");

    readTheme();
    const observer = new MutationObserver(readTheme);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });

    return () => observer.disconnect();
  }, []);

  return theme;
}
