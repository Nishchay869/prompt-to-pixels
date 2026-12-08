import { Suspense } from "react";
import type { Metadata } from "next";
import { CollageStudio } from "@/components/collage/CollageStudio";

export const metadata: Metadata = {
  title: "Make a collage · Prompt to Pixel",
  description: "Lay two to six photos out in a clean grid and save it.",
};

// The studio reads ?src= (an image sent from chat or My creations).
export default function CollagePage() {
  return (
    <Suspense fallback={null}>
      <CollageStudio />
    </Suspense>
  );
}
