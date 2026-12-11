"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { showToast } from "@/components/ui/toast";
import { useRouter } from "@/i18n/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { changedHereRecently } from "../own-change";
import { authorise } from "../realtime";

/**
 * Keeps an open order page current when a colleague, or the customer, changes
 * it, and says so, so nobody acts on what the page showed a minute ago.
 */
export function OrderWatch({
  orderId,
  status,
}: {
  orderId: string;
  status: string;
}) {
  const t = useTranslations("admin.orders.live");
  const router = useRouter();
  const shown = useRef(status);
  useEffect(() => {
    shown.current = status;
  }, [status]);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let channel: RealtimeChannel | null = null;
    let stopped = false;
    void authorise(supabase).then(() => {
      if (stopped) return;
      channel = supabase
        .channel(`order-${orderId}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "orders",
            filter: `id=eq.${orderId}`,
          },
          (change) => {
            const next = (change.new as { status?: string }).status;
            if (next !== shown.current && !changedHereRecently()) {
              showToast({ tone: "info", title: t("changed") });
            }
            router.refresh();
          },
        )
        .subscribe();
    });
    return () => {
      stopped = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [orderId, router, t]);

  return null;
}
