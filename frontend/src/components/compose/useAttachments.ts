"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { errorMessage } from "@/lib/api";
import { MAX_FILES, fileProblem, uploadFile } from "@/lib/uploads";
import type { Uploaded } from "@/lib/uploads";

export type UploadItem = {
  /** Local id, until the server gives one */
  key: string;
  file: File;
  /** A preview for images and videos, made in the browser */
  preview: string | null;
  video: boolean;
  progress: number;
  state: "uploading" | "done" | "error";
  error?: string;
  uploaded?: Uploaded;
  /** Pasted into the text: shown there, not in the file list */
  inline?: boolean;
};

let counter = 0;
const isImage = (f: File) => /^image\/(png|jpe?g|gif|webp)$/.test(f.type);
const isVideo = (f: File) => /^video\//.test(f.type) || /\.(mp4|m4v|mov|3gp|webm)$/i.test(f.name);

/**
 * The files of one message being written: each uploads as soon as it is
 * added, with its progress; a failed one can be retried or removed. `claims`
 * is what the message sends to attach them.
 */
export function useAttachments() {
  const [items, setItems] = useState<UploadItem[]>([]);
  const controllers = useRef(new Map<string, AbortController>());
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const patch = (key: string, change: Partial<UploadItem>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...change } : i)));

  const start = useCallback((item: UploadItem): Promise<Uploaded | null> => {
    const controller = new AbortController();
    controllers.current.set(item.key, controller);
    return uploadFile(item.file, (progress) => patch(item.key, { progress }), controller.signal)
      .then((uploaded) => {
        patch(item.key, { state: "done", progress: 1, uploaded });
        return uploaded;
      })
      .catch((err) => {
        if (!controller.signal.aborted) patch(item.key, { state: "error", error: errorMessage(err) });
        return null;
      })
      .finally(() => controllers.current.delete(item.key));
  }, []);

  /** Adds files; returns each one's upload (null when refused or failed), in order. */
  const add = useCallback(
    (files: File[], { inline = false } = {}): Promise<(Uploaded | null)[]> => {
      const room = MAX_FILES - itemsRef.current.length;
      const fresh: UploadItem[] = files.map((file, i) => {
        const problem = i >= room ? `At most ${MAX_FILES} files per message` : fileProblem(file);
        return {
          key: `u${++counter}`,
          file,
          preview: isImage(file) || isVideo(file) ? URL.createObjectURL(file) : null,
          video: isVideo(file),
          progress: 0,
          state: problem ? "error" : "uploading",
          error: problem ?? undefined,
          inline,
        };
      });
      setItems((list) => [...list, ...fresh]);
      return Promise.all(fresh.map((item) => (item.state === "uploading" ? start(item) : Promise.resolve(null))));
    },
    [start],
  );

  const retry = useCallback(
    (key: string) => {
      const item = itemsRef.current.find((i) => i.key === key);
      if (!item || fileProblem(item.file)) return;
      patch(key, { state: "uploading", progress: 0, error: undefined });
      start(item);
    },
    [start],
  );

  const remove = useCallback((key: string) => {
    controllers.current.get(key)?.abort();
    setItems((list) => {
      const gone = list.find((i) => i.key === key);
      if (gone?.preview) URL.revokeObjectURL(gone.preview);
      return list.filter((i) => i.key !== key);
    });
  }, []);

  const reset = useCallback(() => {
    controllers.current.forEach((c) => c.abort());
    itemsRef.current.forEach((i) => i.preview && URL.revokeObjectURL(i.preview));
    setItems([]);
  }, []);

  useEffect(() => () => itemsRef.current.forEach((i) => i.preview && URL.revokeObjectURL(i.preview)), []);

  const claims = useMemo(
    () => items.filter((i) => i.state === "done" && i.uploaded).map((i) => ({ id: i.uploaded!.id, claimToken: i.uploaded!.claimToken })),
    [items],
  );
  const busy = items.some((i) => i.state === "uploading");

  return { items, add, retry, remove, reset, claims, busy };
}

export type Attachments = ReturnType<typeof useAttachments>;
