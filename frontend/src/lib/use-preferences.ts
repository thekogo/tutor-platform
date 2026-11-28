"use client";

import { useSyncExternalStore } from "react";
import {
  DEFAULT_PREFERENCES,
  getPreferences,
  resolveTheme,
  subscribePreferences,
  type Preferences,
  type ResolvedTheme,
} from "./preferences";

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribePreferences, getPreferences, () => DEFAULT_PREFERENCES);
}

/** The theme actually shown, with "system" resolved against the OS. */
export function useResolvedTheme(): ResolvedTheme {
  const { theme } = usePreferences();
  return useSyncExternalStore(
    subscribePreferences,
    () => resolveTheme(theme),
    () => "light",
  );
}

