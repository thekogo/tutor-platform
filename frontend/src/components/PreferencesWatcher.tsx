"use client";

import { useEffect } from "react";
import { watchPreferences } from "@/lib/preferences";

/** Follows OS colour-scheme changes and preference changes made in other tabs. */
export function PreferencesWatcher() {
  useEffect(() => watchPreferences(), []);
  return null;
}
