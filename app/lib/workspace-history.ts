"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

const WORKSPACE_PREFIX = "codeshifter:workspace:";
const RESET_EVENT = "codeshifter:reset-workspace";

function storageKey(name: string) {
  return `${WORKSPACE_PREFIX}${name}`;
}

export function readSavedWorkspaceValue(name: string): unknown | null {
  const key = storageKey(name);
  const saved = window.localStorage.getItem(key);
  if (saved === null) return null;
  return JSON.parse(saved);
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
    window.addEventListener(RESET_EVENT, reset);
    return () => window.removeEventListener(RESET_EVENT, reset);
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
