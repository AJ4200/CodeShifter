"use client";

import { useEffect, useState } from "react";
import { Toaster } from "sonner";

export function ThemedToaster() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    const root = document.documentElement;
    const readTheme = () => setTheme(root.dataset.theme === "light" ? "light" : "dark");

    readTheme();
    const observer = new MutationObserver(readTheme);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });

    return () => observer.disconnect();
  }, []);

  return <Toaster richColors position="top-right" theme={theme} />;
}
