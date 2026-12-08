import type { Metadata } from "next";
import { LegalPage } from "@/components/auth/LegalPage";

export const metadata: Metadata = { title: "Privacy Policy · Prompt to Pixel" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="December 2026"
      sections={[
        {
          heading: "What we store",
          body: "Your email and a hashed password (handled by Supabase Auth), your chats, the media you upload, and the creations and skills you save. Guests are identified by a random cookie instead of an account.",
        },
        {
          heading: "How it's used",
          body: "Only to run the service: sending your prompts and media to the generation agent (fal), showing your history and gallery, and keeping you signed in.",
        },
        {
          heading: "Third parties",
          body: "Prompts and media are processed by fal to generate results. Account data and history are stored in Supabase. We don't sell your data or use it for advertising.",
        },
        {
          heading: "Your choices",
          body: "You can delete chats (and their creations) at any time from the sidebar. To delete your account, contact the site owner.",
        },
      ]}
    />
  );
}
