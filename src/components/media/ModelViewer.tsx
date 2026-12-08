"use client";

import { useEffect, useState, type DetailedHTMLProps, type HTMLAttributes } from "react";
import { Box, Loader2 } from "lucide-react";
import { onDownload } from "@/lib/download";

type ModelViewerAttrs = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
  src: string;
  alt?: string;
  "camera-controls"?: boolean | "";
  "auto-rotate"?: boolean | "";
  "shadow-intensity"?: string;
  exposure?: string;
  "environment-image"?: string;
  "camera-orbit"?: string;
  "interaction-prompt"?: "auto" | "none";
  ref?: React.Ref<HTMLElement> | ((el: HTMLElement | null) => void);
};

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": ModelViewerAttrs;
    }
  }
}

/**
 * Interactive 3D preview (GLB/GLTF) using Google's <model-viewer> web
 * component. The library is loaded client-side only, on first use.
 */
export function ModelViewer({ src, className }: { src: string; className?: string }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import("@google/model-viewer")
      .then(() => !cancelled && setReady(true))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) {
    return (
      <a href={src} target="_blank" rel="noreferrer" download onClick={onDownload(src, "3d-model")} className="flex items-center gap-2 p-4 text-sm underline">
        <Box className="size-4" /> Download 3D model
      </a>
    );
  }

  return (
    <div className={className}>
      {ready ? (
        <model-viewer
          src={src}
          alt="Generated 3D model"
          camera-controls=""
          auto-rotate=""
          shadow-intensity="1"
          exposure="1"
          style={{ width: "100%", height: "100%", background: "transparent" }}
        />
      ) : (
        <div className="grid size-full place-items-center text-muted">
          <Loader2 className="size-5 animate-spin" />
        </div>
      )}
    </div>
  );
}
