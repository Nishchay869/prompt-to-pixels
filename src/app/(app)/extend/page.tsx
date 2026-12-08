import { Suspense } from "react";
import type { Metadata } from "next";
import { ExtendStudio } from "@/components/extend/ExtendStudio";

export const metadata: Metadata = {
  title: "Extend a photo · Prompt to Pixel",
  description: "Grow a photo outward to any aspect ratio without cropping.",
};

// The studio reads ?src= (an image sent from chat or My creations).
export default function ExtendPage() {
  return (
    <Suspense fallback={null}>
      <ExtendStudio />
    </Suspense>
  );
}
