import { requireApiAuth } from "@/lib/auth";
import { localNotificationBus } from "@/lib/local-store";
import type { DashboardNotification } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode("event: connected\ndata: {}\n\n"));

      const onNotification = (notification: DashboardNotification) => {
        try {
          controller.enqueue(
            encoder.encode(
              `event: notification\ndata: ${JSON.stringify(notification)}\n\n`
            )
          );
        } catch {
          // Stream already closed
        }
      };

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keep-alive\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20000);

      localNotificationBus.on("notification", onNotification);

      cleanup = () => {
        clearInterval(heartbeat);
        localNotificationBus.off("notification", onNotification);
      };
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
