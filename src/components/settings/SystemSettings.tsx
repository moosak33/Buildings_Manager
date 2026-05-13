import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Settings2, Save, Loader2, Globe, DollarSign, Calendar } from "lucide-react";

interface SystemSetting {
  id: string;
  setting_key: string;
  setting_value: string;
  setting_type: string;
  description: string | null;
}

const LANGUAGES = [
  { value: "ar", label: "العربية" },
  { value: "en", label: "English" },
];

const CURRENCIES = [
  { value: "OMR", label: "ريال عماني (OMR)" },
  { value: "SAR", label: "ريال سعودي (SAR)" },
  { value: "AED", label: "درهم إماراتي (AED)" },
  { value: "KWD", label: "دينار كويتي (KWD)" },
  { value: "BHD", label: "دينار بحريني (BHD)" },
  { value: "QAR", label: "ريال قطري (QAR)" },
  { value: "USD", label: "دولار أمريكي (USD)" },
];

const DATE_FORMATS = [
  { value: "dd/MM/yyyy", label: "يوم/شهر/سنة (31/12/2024)" },
  { value: "MM/dd/yyyy", label: "شهر/يوم/سنة (12/31/2024)" },
  { value: "yyyy-MM-dd", label: "سنة-شهر-يوم (2024-12-31)" },
  { value: "dd-MM-yyyy", label: "يوم-شهر-سنة (31-12-2024)" },
];

const TIMEZONES = [
  { value: "Asia/Muscat", label: "مسقط (GMT+4)" },
  { value: "Asia/Riyadh", label: "الرياض (GMT+3)" },
  { value: "Asia/Dubai", label: "دبي (GMT+4)" },
  { value: "Asia/Kuwait", label: "الكويت (GMT+3)" },
  { value: "Asia/Bahrain", label: "البحرين (GMT+3)" },
  { value: "Asia/Qatar", label: "قطر (GMT+3)" },
];

export default function SystemSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [language, setLanguage] = useState("ar");
  const [currency, setCurrency] = useState("OMR");
  const [dateFormat, setDateFormat] = useState("dd/MM/yyyy");
  const [timezone, setTimezone] = useState("Asia/Muscat");

  const { data: settings = [], isLoading } = useQuery({
    queryKey: ["system_settings", "general"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("*")
        .in("setting_key", ["language", "currency", "date_format", "timezone"]);
      if (error) throw error;
      return data as SystemSetting[];
    },
  });

  useEffect(() => {
    if (settings.length > 0) {
      const lang = settings.find((s) => s.setting_key === "language");
      const curr = settings.find((s) => s.setting_key === "currency");
      const dateF = settings.find((s) => s.setting_key === "date_format");
      const tz = settings.find((s) => s.setting_key === "timezone");

      if (lang) setLanguage(lang.setting_value);
      if (curr) setCurrency(curr.setting_value);
      if (dateF) setDateFormat(dateF.setting_value);
      if (tz) setTimezone(tz.setting_value);
    }
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: async ({ key, value }: { key: string; value: string }) => {
      const { error } = await supabase
        .from("system_settings")
        .update({ setting_value: value })
        .eq("setting_key", key);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system_settings"] });
    },
  });

  const handleSave = async () => {
    try {
      await Promise.all([
        updateMutation.mutateAsync({ key: "language", value: language }),
        updateMutation.mutateAsync({ key: "currency", value: currency }),
        updateMutation.mutateAsync({ key: "date_format", value: dateFormat }),
        updateMutation.mutateAsync({ key: "timezone", value: timezone }),
      ]);
      toast({ title: "تم حفظ إعدادات النظام بنجاح" });
    } catch (error: any) {
      toast({
        title: "خطأ في حفظ الإعدادات",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings2 className="h-5 w-5" />
          إعدادات النظام
        </CardTitle>
        <CardDescription>
          إعدادات عامة للنظام والتنسيق
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Language Settings */}
        <div className="space-y-4">
          <h3 className="font-medium flex items-center gap-2 text-sm">
            <Globe className="h-4 w-4" />
            اللغة والمنطقة
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 hidden">
              <Label htmlFor="language">لغة النظام</Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger id="language">
                  <SelectValue placeholder="اختر اللغة" />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((lang) => (
                    <SelectItem key={lang.value} value={lang.value}>
                      {lang.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                لغة واجهة المستخدم الافتراضية
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="timezone">المنطقة الزمنية</Label>
              <Select value={timezone} onValueChange={setTimezone}>
                <SelectTrigger id="timezone">
                  <SelectValue placeholder="اختر المنطقة الزمنية" />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONES.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value}>
                      {tz.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Currency Settings */}
        <div className="space-y-4">
          <h3 className="font-medium flex items-center gap-2 text-sm">
            <DollarSign className="h-4 w-4" />
            العملة
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="currency">العملة الافتراضية</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger id="currency">
                  <SelectValue placeholder="اختر العملة" />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((curr) => (
                    <SelectItem key={curr.value} value={curr.value}>
                      {curr.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                العملة المستخدمة في التقارير والفواتير
              </p>
            </div>
          </div>
        </div>

        {/* Date Format Settings */}
        <div className="space-y-4">
          <h3 className="font-medium flex items-center gap-2 text-sm">
            <Calendar className="h-4 w-4" />
            تنسيق التاريخ
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="date_format">تنسيق عرض التاريخ</Label>
              <Select value={dateFormat} onValueChange={setDateFormat}>
                <SelectTrigger id="date_format">
                  <SelectValue placeholder="اختر تنسيق التاريخ" />
                </SelectTrigger>
                <SelectContent>
                  {DATE_FORMATS.map((format) => (
                    <SelectItem key={format.value} value={format.value}>
                      {format.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                طريقة عرض التاريخ في جميع أنحاء النظام
              </p>
            </div>
          </div>
        </div>

        <Button
          onClick={handleSave}
          disabled={updateMutation.isPending}
          className="mt-4"
        >
          {updateMutation.isPending ? (
            <Loader2 className="h-4 w-4 ml-2 animate-spin" />
          ) : (
            <Save className="h-4 w-4 ml-2" />
          )}
          حفظ الإعدادات
        </Button>
      </CardContent>
    </Card>
  );
}
