import type { Metadata } from "next";
import { EnhanceStudio } from "@/components/enhance/EnhanceStudio";

export const metadata: Metadata = {
  title: "Enhance a photo · Prompt to Pixel",
  description: "Upload a photo, answer a few suggested questions, and get it retouched and upscaled.",
};

export default function EnhancePage() {
  return <EnhanceStudio />;
}
