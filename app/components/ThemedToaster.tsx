"use client";

import { Toaster } from "sonner";
import { useAppTheme } from "../lib/use-app-theme";

export function ThemedToaster() {
  const theme = useAppTheme();
  return <Toaster richColors position="top-right" theme={theme} />;
}
