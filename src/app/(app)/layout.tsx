import { Suspense } from "react";
import { ThreadSidebar } from "@/components/sidebar/ThreadSidebar";
import { AssetDrawer } from "@/components/sidebar/AssetDrawer";
import { SkillEditor, SkillsDialog } from "@/components/skills/SkillsDialog";

/** The studio shell: sidebar, chat area, creations drawer and skill dialogs. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="flex h-dvh overflow-hidden">
        <Suspense
          fallback={<aside className="hidden w-64 shrink-0 border-r border-border bg-panel md:block" />}
        >
          <ThreadSidebar />
        </Suspense>
        <main className="relative flex min-w-0 flex-1 flex-col">{children}</main>
        <AssetDrawer />
      </div>
      <SkillsDialog />
      <SkillEditor />
    </>
  );
}
