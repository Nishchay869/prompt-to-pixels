import type { Metadata } from "next";
import { TemplatesPage } from "@/components/templates/TemplatesPage";

export const metadata: Metadata = {
  title: "Templates · Prompt to Pixel",
  description: "Pick a look, add your photo, and get it in the same style.",
};

export default function Page() {
  return <TemplatesPage />;
}
