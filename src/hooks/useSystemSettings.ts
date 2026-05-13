import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface SystemSettings {
  language: string;
  currency: string;
  date_format: string;
  timezone: string;
  session_timeout: string;
  max_login_attempts: string;
  password_expiry_days: string;
  require_2fa: string;
}

const DEFAULT_SETTINGS: SystemSettings = {
  language: "ar",
  currency: "OMR",
  date_format: "dd/MM/yyyy",
  timezone: "Asia/Muscat",
  session_timeout: "60",
  max_login_attempts: "5",
  password_expiry_days: "90",
  require_2fa: "false",
};

export function useSystemSettings() {
  const { data: rows = [] } = useQuery({
    queryKey: ["system_settings_all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("setting_key, setting_value");
      if (error) throw error;
      return data as { setting_key: string; setting_value: string }[];
    },
    staleTime: 0, // always fetch latest settings
  });

  const settings: SystemSettings = { ...DEFAULT_SETTINGS };
  rows.forEach((row) => {
    (settings as any)[row.setting_key] = row.setting_value;
  });

  return settings;
}
