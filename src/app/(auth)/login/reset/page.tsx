import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetView } from "@/components/auth/ResetView";

export const metadata: Metadata = { title: "New password · Prompt to Pixel" };

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <ResetView />
    </AuthShell>
  );
}
