import { useEffect, useRef } from "react";
import { toast } from "sonner";

import { toDateKey } from "@/lib/discipline";

const REMINDED_KEY = "d365-reminded-on";

export function notificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

/**
 * Reminds the user to do tonight's review once the reminder time has passed. It can only
 * run while the app is open in a browser tab: there is no push service behind it.
 */
export function useReviewReminder(options: {
  enabled: boolean;
  time: string;
  reviewDates: readonly string[];
}) {
  const { enabled, time } = options;
  const reviewDates = useRef(options.reviewDates);
  reviewDates.current = options.reviewDates;

  useEffect(() => {
    if (!enabled) return;
    const [h, m] = time.split(":").map(Number);
    const reminderMinutes = (h ?? 21) * 60 + (m ?? 0);

    const check = () => {
      const now = new Date();
      const today = toDateKey(now);
      if (now.getHours() * 60 + now.getMinutes() < reminderMinutes) return;
      if (reviewDates.current.includes(today)) return;
      try {
        if (window.localStorage.getItem(REMINDED_KEY) === today) return;
        window.localStorage.setItem(REMINDED_KEY, today);
      } catch {
        return;
      }

      toast("Time for tonight's review", {
        description: "Take two minutes to tick off your 10 rules before bed.",
        duration: 15_000,
      });
      if (notificationsSupported() && Notification.permission === "granted") {
        try {
          new Notification("Discipline365", {
            body: "Time for tonight's review. Tick off your 10 rules before bed.",
            icon: "/favicon.svg",
          });
        } catch {
          // Some mobile browsers only allow notifications from a service worker.
        }
      }
    };

    check();
    const id = window.setInterval(check, 30_000);
    return () => window.clearInterval(id);
  }, [enabled, time]);
}
