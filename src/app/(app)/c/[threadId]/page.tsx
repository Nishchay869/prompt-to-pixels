import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { ChatWindow } from "@/components/chat/ChatWindow";

type Params = Promise<{ threadId: string }>;

export default function ThreadPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="grid h-full place-items-center text-muted">
          <Loader2 className="size-5 animate-spin" />
        </div>
      }
    >
      <Thread params={params} />
    </Suspense>
  );
}

async function Thread({ params }: { params: Params }) {
  const { threadId } = await params;
  return <ChatWindow key={threadId} threadId={threadId} />;
}
