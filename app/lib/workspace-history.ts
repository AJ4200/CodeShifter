"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

const WORKSPACE_PREFIX = "codeshifter:workspace:";
const RESET_EVENT = "codeshifter:reset-workspace";
const RELOAD_EVENT = "codeshifter:reload-workspace";
const HISTORY_KEY = `${WORKSPACE_PREFIX}history`;
const MAX_HISTORY_ENTRIES = 50;

export type WorkspaceHistoryFeature =
  | "shifter"
  | "explain"
  | "optimizer"
  | "snippets"
  | "projects";

export interface WorkspaceHistoryEntry {
  id: string;
  feature: WorkspaceHistoryFeature;
  title: string;
  detail: string;
  preview: string;
  createdAt: string;
  values: Record<string, unknown>;
}

function storageKey(name: string) {
  return `${WORKSPACE_PREFIX}${name}`;
}

export function readSavedWorkspaceValue(name: string): unknown | null {
  const key = storageKey(name);
  const saved = window.localStorage.getItem(key);
  if (saved === null) return null;
  return JSON.parse(saved);
}

function isHistoryEntry(value: unknown): value is WorkspaceHistoryEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === "string" &&
    typeof entry.createdAt === "string" &&
    typeof entry.title === "string" &&
    typeof entry.detail === "string" &&
    typeof entry.preview === "string" &&
    ["shifter", "explain", "optimizer", "snippets", "projects"].includes(String(entry.feature)) &&
    typeof entry.values === "object" &&
    entry.values !== null &&
    !Array.isArray(entry.values)
  );
}

export function readWorkspaceHistory(): WorkspaceHistoryEntry[] {
  const saved = window.localStorage.getItem(HISTORY_KEY);
  if (saved === null) return [];
  const value: unknown = JSON.parse(saved);
  if (!Array.isArray(value)) {
    window.localStorage.removeItem(HISTORY_KEY);
    throw new Error("Saved history was invalid and has been removed.");
  }
  return value.filter(isHistoryEntry);
}

function writeWorkspaceHistory(entries: WorkspaceHistoryEntry[]) {
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY_ENTRIES)));
  window.dispatchEvent(new CustomEvent("codeshifter:history-updated"));
}

export function recordWorkspaceHistory(
  entry: Omit<WorkspaceHistoryEntry, "id" | "createdAt">,
) {
  const record: WorkspaceHistoryEntry = {
    ...entry,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  writeWorkspaceHistory([record, ...readWorkspaceHistory()]);
}

export function renameWorkspaceHistoryEntry(id: string, title: string) {
  const nextTitle = title.trim();
  if (!nextTitle || nextTitle.length > 80) {
    throw new Error("History names must contain 1 to 80 characters.");
  }
  writeWorkspaceHistory(
    readWorkspaceHistory().map((entry) => entry.id === id ? { ...entry, title: nextTitle } : entry),
  );
}

export function deleteWorkspaceHistoryEntry(id: string) {
  writeWorkspaceHistory(readWorkspaceHistory().filter((entry) => entry.id !== id));
}

export function restoreWorkspaceHistoryEntry(entry: WorkspaceHistoryEntry) {
  for (const [name, value] of Object.entries(entry.values)) {
    if (!name || name === "history") continue;
    window.localStorage.setItem(storageKey(name), JSON.stringify(value));
  }
  window.dispatchEvent(new CustomEvent(RELOAD_EVENT, { detail: entry.values }));
}

export function clearSavedWorkspace() {
  try {
    const keys = Object.keys(window.localStorage).filter((key) => key.startsWith(WORKSPACE_PREFIX));
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch (error) {
    console.error("Could not clear saved workspace history:", error);
    throw new Error("Could not clear saved workspace history in this browser.");
  }
  window.dispatchEvent(new CustomEvent(RESET_EVENT));
}

export function usePersistentState<T>(
  name: string,
  initialValue: T,
  isValid: (value: unknown) => value is T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initialValue);
  const [ready, setReady] = useState(false);
  const initialRef = useRef(initialValue);
  const validatorRef = useRef(isValid);
  const valueRef = useRef(value);
  const skipNextSave = useRef(false);
  const key = storageKey(name);
  valueRef.current = value;

  useEffect(() => {
    validatorRef.current = isValid;
  }, [isValid]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved !== null) {
        const parsed: unknown = JSON.parse(saved);
        if (validatorRef.current(parsed)) {
          setValue(parsed);
        } else {
          window.localStorage.removeItem(key);
          console.warn(`Removed invalid saved workspace state: ${name}`);
        }
      }
    } catch (error) {
      console.error(`Could not restore saved workspace state: ${name}`, error);
      try {
        window.localStorage.removeItem(key);
      } catch (cleanupError) {
        console.error(`Could not remove invalid workspace state: ${name}`, cleanupError);
      }
    } finally {
      setReady(true);
    }

    const reset = () => {
      if (Object.is(valueRef.current, initialRef.current)) return;
      skipNextSave.current = true;
      setValue(initialRef.current);
    };
    const reload = (event: Event) => {
      const values = (event as CustomEvent<Record<string, unknown>>).detail;
      if (!Object.prototype.hasOwnProperty.call(values, name)) return;
      const saved = values[name];
      if (validatorRef.current(saved)) {
        setValue(saved);
      } else {
        console.warn(`Ignored invalid restored workspace state: ${name}`);
      }
    };
    window.addEventListener(RESET_EVENT, reset);
    window.addEventListener(RELOAD_EVENT, reload);
    return () => {
      window.removeEventListener(RESET_EVENT, reset);
      window.removeEventListener(RELOAD_EVENT, reload);
    };
  }, [key, name]);

  useEffect(() => {
    if (!ready) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Could not save workspace state: ${name}`, error);
    }
  }, [key, name, ready, value]);

  return [value, setValue];
}

export const isStoredString = (value: unknown): value is string => typeof value === "string";
export const isStoredBoolean = (value: unknown): value is boolean => typeof value === "boolean";
