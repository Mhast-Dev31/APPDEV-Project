"use client";

import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import { getStoredUserSnapshot, isAdminUser, subscribeToAuth } from "@/lib/api";

export default function AdminOnly({ children }: { children: ReactNode }) {
  const user = useSyncExternalStore(
    subscribeToAuth,
    getStoredUserSnapshot,
    () => null
  );

  if (!isAdminUser(user)) {
    return null;
  }

  return <>{children}</>;
}
