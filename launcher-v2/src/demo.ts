// Investor build only (round 29): real app logos and pictures from
// D:\KOS-demo-art (copied to the console by /usr/libexec/kos-demo-art, served
// by the helper). Never in the repo; without the folder K.OS's own marks show.
import { useEffect, useState } from "react";

// File names use the helper's app ids
const FILE_NAME: Record<string, string> = { hbo: "hbomax" };
let files: string[] = [];
const watchers = new Set<() => void>();

fetch("/api/demo-art", { cache: "no-store" })
  .then((r) => r.json())
  .then((j) => {
    files = Array.isArray(j?.files) ? j.files.filter((f: unknown) => typeof f === "string") : [];
    for (const watcher of watchers) watcher();
  })
  .catch(() => {});

export function demoArt(kind: string, slot: "logo" | "icon" | "hero") {
  const name = files.find((f) => f.startsWith(`${FILE_NAME[kind] ?? kind}-${slot}.`));
  return name ? `/demo-art/${name}` : undefined;
}

// Redraws the caller once the list has arrived
export function useDemoArt() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const watcher = () => redraw((n) => n + 1);
    watchers.add(watcher);
    return () => {
      watchers.delete(watcher);
    };
  }, []);
}
