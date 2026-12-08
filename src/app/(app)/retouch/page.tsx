import { Suspense } from "react";
import type { Metadata } from "next";
import { RetouchStudio } from "@/components/retouch/RetouchStudio";

export const metadata: Metadata = {
  title: "Retouch a photo · Prompt to Pixel",
  description: "Pick the fixes you want and get a clean, natural retouch.",
};

// The studio reads ?src= (an image sent from chat or My creations).
export default function RetouchPage() {
  return (
    <Suspense fallback={null}>
      <RetouchStudio />
    </Suspense>
  );
}
