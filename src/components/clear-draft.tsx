"use client";

import { useEffect } from "react";

/** Removes a saved draft once its text is safely stored on the server. */
export function ClearDraft({ draftKey, text }: { draftKey: string; text: string }) {
  useEffect(() => {
    if (localStorage.getItem(draftKey)?.trim() === text) localStorage.removeItem(draftKey);
  }, [draftKey, text]);
  return null;
}
