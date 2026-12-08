import { Suspense } from "react";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginView } from "@/components/auth/LoginView";

export const metadata: Metadata = { title: "Log in · Prompt to Pixel" };

export default function LoginPage() {
  return (
    <AuthShell>
      <Suspense fallback={<Loader2 className="mx-auto size-5 animate-spin text-muted" />}>
        <LoginView />
      </Suspense>
    </AuthShell>
  );
}
