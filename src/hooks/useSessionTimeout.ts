import { useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSystemSettings } from "@/hooks/useSystemSettings";

/**
 * يراقب نشاط المستخدم ويُسجّل خروجه تلقائياً عند انتهاء مهلة عدم النشاط
 * المهلة تُقرأ من إعدادات النظام (session_timeout بالدقائق)
 */
export function useSessionTimeout() {
  const { session_timeout } = useSystemSettings();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const resetTimer = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    const timeoutMs = parseInt(session_timeout, 10) * 60 * 1000;
    // Guard: minimum 5 min, maximum 8 hours
    const clampedMs = Math.min(Math.max(timeoutMs, 5 * 60 * 1000), 8 * 60 * 60 * 1000);

    timeoutRef.current = setTimeout(() => {
      signOut();
    }, clampedMs);
  }, [session_timeout, signOut]);

  useEffect(() => {
    const events = ["mousedown", "mousemove", "keydown", "scroll", "touchstart", "click"];

    const handleActivity = () => resetTimer();

    events.forEach((event) => window.addEventListener(event, handleActivity, { passive: true }));

    // Start the initial timer
    resetTimer();

    return () => {
      events.forEach((event) => window.removeEventListener(event, handleActivity));
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [resetTimer]);
}
