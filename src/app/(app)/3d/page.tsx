import type { Metadata } from "next";
import { Object3dStudio } from "@/components/object3d/Object3dStudio";

export const metadata: Metadata = {
  title: "3D object video · Prompt to Pixel",
  description: "Say an idea, get a 3D model of it and a video of it turning round.",
};

export default function Object3dPage() {
  return <Object3dStudio />;
}
