import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/** Simple layout for the Terms and Privacy pages linked from the login form. */
export function LegalPage({
  title,
  updated,
  sections,
}: {
  title: string;
  updated: string;
  sections: Array<{ heading: string; body: string }>;
}) {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-10">
      <Link href="/login" className="mb-8 inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ChevronLeft className="size-4" /> Back to log in
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated {updated}</p>
      <div className="mt-8 space-y-6 text-[15px] leading-7 text-fg/90">
        {sections.map((s) => (
          <section key={s.heading}>
            <h2 className="mb-1 font-semibold">{s.heading}</h2>
            <p>{s.body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
