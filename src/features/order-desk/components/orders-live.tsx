"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { WifiOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { showToast } from "@/components/ui/toast";
import { usePathname, useRouter } from "@/i18n/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { formatXaf } from "@/lib/utils/money";
import { authorise } from "../realtime";
import { chime, soundEnabled, unlockAudio } from "../sound";

type OrderInsert = {
  number: string;
  customer_name: string;
  total_xaf: number | null;
};

const RETRY_MS = [2_000, 5_000, 10_000, 30_000];

/**
 * Mounted once in the dashboard. Row level security decides which changes
 * arrive, so a visitor's browser receives nothing. New orders show a notice
 * on any dashboard page; the order list refreshes on every change. After a
 * lost connection it reconnects and refreshes, so nothing is missed.
 */
export function OrdersLive() {
  const t = useTranslations("admin.orders.live");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [down, setDown] = useState(false);

  // Read the latest values inside long-lived callbacks.
  const latest = useRef({ pathname, router, t, locale });
  useEffect(() => {
    latest.current = { pathname, router, t, locale };
  });

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let channel: RealtimeChannel | null = null;
    let attempt = 0;
    let wasDown = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let refreshSoon: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const onList = () => latest.current.pathname === "/admin/orders";
    const refreshList = () => {
      clearTimeout(refreshSoon);
      refreshSoon = setTimeout(() => {
        if (onList()) latest.current.router.refresh();
      }, 400);
    };

    function announce(order: OrderInsert) {
      const { t, locale, router } = latest.current;
      showToast({
        tone: "info",
        title: t("newOrder", { number: order.number }),
        description:
          order.total_xaf === null
            ? t("newOrderQuote", { name: order.customer_name })
            : t("newOrderBody", {
                name: order.customer_name,
                total: formatXaf(order.total_xaf, locale),
              }),
        action: {
          label: t("open"),
          onClick: () => router.push(`/admin/orders/${order.number}`),
        },
      });
      if (soundEnabled()) chime();
    }

    function lost() {
      if (stopped) return;
      wasDown = true;
      setDown(true);
      if (channel) void supabase.removeChannel(channel);
      channel = null;
      clearTimeout(retry);
      retry = setTimeout(
        () => void connect(),
        RETRY_MS[Math.min(attempt++, RETRY_MS.length - 1)],
      );
    }

    async function connect() {
      if (stopped || channel) return;
      await authorise(supabase);
      if (stopped || channel) return;
      channel = supabase
        .channel("order-desk")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "orders" },
          (change) => {
            if (change.eventType === "INSERT")
              announce(change.new as OrderInsert);
            refreshList();
          },
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            attempt = 0;
            setDown(false);
            if (wasDown) {
              wasDown = false;
              // Orders placed while we were away arrived without an event.
              refreshList();
              showToast({ tone: "success", title: latest.current.t("back") });
            }
          } else if (
            status === "CHANNEL_ERROR" ||
            status === "TIMED_OUT" ||
            status === "CLOSED"
          ) {
            lost();
          }
        });
    }

    const reconnectNow = () => {
      if (!wasDown) return;
      clearTimeout(retry);
      void connect();
    };
    const catchUp = () => {
      if (document.visibilityState === "visible") refreshList();
    };
    // Browsers only allow sound after the person has touched the page.
    const unlock = () => {
      if (soundEnabled()) unlockAudio();
    };

    void connect();
    window.addEventListener("online", reconnectNow);
    window.addEventListener("offline", lost);
    document.addEventListener("visibilitychange", catchUp);
    document.addEventListener("pointerdown", unlock);
    document.addEventListener("keydown", unlock);
    return () => {
      stopped = true;
      clearTimeout(retry);
      clearTimeout(refreshSoon);
      if (channel) void supabase.removeChannel(channel);
      window.removeEventListener("online", reconnectNow);
      window.removeEventListener("offline", lost);
      document.removeEventListener("visibilitychange", catchUp);
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
    };
  }, []);

  if (!down) return null;
  return (
    <p
      role="status"
      data-live-paused
      className="fixed inset-x-4 bottom-4 z-40 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-paper shadow-raised"
    >
      <WifiOff aria-hidden className="size-4 shrink-0" />
      {t("paused")}
    </p>
  );
}
