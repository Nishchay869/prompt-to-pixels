import type { Metadata } from "next";
import { AnimateStudio } from "@/components/animate/AnimateStudio";

export const metadata: Metadata = {
  title: "Photo to video · Prompt to Pixel",
  description: "Turn any photo, anime picture or drawing into a short video.",
};

export default function AnimatePage() {
  return <AnimateStudio />;
}
