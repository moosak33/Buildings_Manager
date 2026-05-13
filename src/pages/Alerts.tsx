import { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSystemSettings } from "@/hooks/useSystemSettings";
import { formatCurrency } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Bell, BellOff, Check, CheckCheck, AlertTriangle,
  Calendar, CreditCard, Wrench, Trash2, RefreshCw, Mail, Loader2,
} from "lucide-react";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import type { Database } from "@/integrations/supabase/types";

type AlertType = Database["public"]["Enums"]["alert_type"];

const ALERT_TYPE_CONFIG: Record<AlertType, {
  label: string;
  icon: typeof Bell;
  iconBg: string;
  iconColor: string;
  badgeBg: string;
  badgeColor: string;
  rowBorder: string;
}> = {
  contract_expiring: {
    label: "انتهاء عقد",
    icon: Calendar,
    iconBg: "bg-amber-100",
    iconColor: "text-amber-600",
    badgeBg: "bg-amber-100",
    badgeColor: "text-amber-700",
    rowBorder: "border-amber-100",
  },
  contract_expired: {
    label: "عقد منتهي",
    icon: AlertTriangle,
    iconBg: "bg-violet-100",
    iconColor: "text-violet-600",
    badgeBg: "bg-violet-100",
    badgeColor: "text-violet-700",
    rowBorder: "border-violet-100",
  },
  payment_overdue: {
    label: "دفعة متأخرة",
    icon: CreditCard,
    iconBg: "bg-red-100",
    iconColor: "text-red-600",
    badgeBg: "bg-red-100",
    badgeColor: "text-red-700",
    rowBorder: "border-red-100",
  },
  maintenance_required: {
    label: "صيانة مطلوبة",
    icon: Wrench,
    iconBg: "bg-blue-100",
    iconColor: "text-blue-600",
    badgeBg: "bg-blue-100",
    badgeColor: "text-blue-700",
    rowBorder: "border-blue-100",
  },
};

const ALL_CURRENCY_LABELS = [
  "ريال عماني", "ريال سعودي", "درهم", "دينار كويتي",
  "دينار بحريني", "ريال قطري", "دولار",
  "ر.س", "ر.ع", "د.ك", "د.ب",
  "OMR", "SAR", "AED", "KWD", "BHD", "QAR", "USD",
];

type TabValue = "all" | "unread" | "dismissed";

export default function Alerts() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const { currency } = useSystemSettings();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabValue>("all");
  const [sendingEmailIds, setSendingEmailIds] = useState<Set<string>>(new Set());
  const hasAutoChecked = useRef(false);

  const formatAlertMessage = useMemo(() => {
    const escaped = ALL_CURRENCY_LABELS.map(l => l.replace(/\./g, "\\."));
    const pattern = new RegExp(`([\\d٠-٩][\\d٠-٩,.]*) (?:${escaped.join("|")})`, "g");
    return (msg: string | null): string | null => {
      if (!msg) return msg;
      return msg.replace(pattern, (_match, amount) => {
        const num = parseFloat(amount.replace(/,/g, ""));
        if (isNaN(num)) return _match;
        return formatCurrency(num, currency);
      });
    };
  }, [currency]);

  const { data: alerts = [], isLoading } = useQuery({
    queryKey: ["alerts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("alerts").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("alerts").update({ is_read: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["alerts"] }),
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("alerts").update({ is_read: true }).eq("is_read", false);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      toast({ title: "تم تحديد جميع التنبيهات كمقروءة" });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("alerts").update({ is_dismissed: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      toast({ title: "تم تجاهل التنبيه" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("alerts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      toast({ title: "تم حذف التنبيه" });
    },
  });

  const generateAlertsMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("generate-alerts");
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      toast({
        title: "تم فحص التنبيهات",
        description: `تم إلغاء ${data?.alertsGenerated || 0} تنبيه جديد`,
      });
    },
    onError: (error) => {
      toast({ title: "خطأ في إنشاء التنبيهات", description: error.message, variant: "destructive" });
    },
  });

  useEffect(() => {
    if (!hasAutoChecked.current && !isLoading) {
      hasAutoChecked.current = true;
      generateAlertsMutation.mutate();
    }
  }, [isLoading]);

  const { data: emailSettings = [] } = useQuery({
    queryKey: ["email_settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("email_settings").select("*");
      if (error) throw error;
      return data;
    },
  });

  const getEmailSetting = (key: string, defaultValue: string) => {
    const setting = emailSettings.find((s: any) => s.setting_key === key);
    return setting?.setting_value || defaultValue;
  };

  const buildMailtoFallback = (alertType: AlertType, title: string, message: string | null, recipientEmail: string) => {
    const typeLabels: Record<string, string> = {
      contract_expiring: "تنبيه: عقد إيجار قارب على الانتهاء",
      contract_expired: "تنبيه: عقد إيجار منتهي",
      payment_overdue: "تنبيه: دفعة متأخرة",
      maintenance_required: "تنبيه: صيانة مطلوبة",
    };
    const subject = typeLabels[alertType] || title;
    const recipientName = getEmailSetting("recipient_name", "مدير النظام");
    const body = [
      `مرحباً ${recipientName}،`,
      "", `${title}`, "", message || "", "",
      "يرجى اتخاذ الإجراءات اللازمة.", "",
      "مع تحيات،", "نظام إدارة المباني",
    ].join("\n");
    const mailtoLink = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(mailtoLink, "_blank");
  };

  const sendEmailNotification = async (alertId: string, alertType: AlertType, title: string, message: string | null) => {
    const recipientEmail = getEmailSetting("recipient_email", "");
    const recipientName = getEmailSetting("recipient_name", "مدير النظام");
    if (!recipientEmail) {
      toast({ title: "لم يتم تعيين البريد الإلكتروني", description: "يرجى تعيين البريد في الإعدادات", variant: "destructive" });
      return;
    }
    setSendingEmailIds(prev => new Set(prev).add(alertId));
    try {
      // Try silent sending via Edge Function (Resend)
      const { error } = await supabase.functions.invoke("send-alert-email", {
        body: {
          alertType, recipientEmail, recipientName,
          details: {
            tenantName: message?.match(/المستأجر (.*?) للوحدة/)?.[1]?.trim() || message?.match(/للمستأجر (.*?) \(/)?.[1]?.trim(),
            unitNumber: message?.match(/للوحدة ([^\s]+)/)?.[1] || message?.match(/\((.*?) -/)?.[1]?.trim(),
            buildingName: message?.match(/في (.*?) (?:سينتهي|انتهى)/)?.[1]?.trim() || message?.match(/- (.*?)\)/)?.[1]?.trim(),
            expiryDate: message?.match(/بتاريخ (.*)$/)?.[1],
            dueDate: message?.match(/منذ (.*)$/)?.[1],
            amount: parseFloat(message?.match(/بقيمة ([\d\.]+)/)?.[1] || "0"),
          },
        },
      });
      if (error) throw error;
      toast({ title: "✅ تم إرسال البريد بنجاح", description: `تم إرسال إشعار: ${title}` });
    } catch (error: any) {
      // Fallback: open local mail client
      buildMailtoFallback(alertType, title, message, recipientEmail);
      toast({ title: "تم فتح تطبيق البريد", description: "فشل الإرسال الصامت، تم فتح تطبيق البريد بدلاً من ذلك", variant: "default" });
    } finally {
      setSendingEmailIds(prev => { const s = new Set(prev); s.delete(alertId); return s; });
    }
  };

  const sendAllEmailNotifications = async () => {
    const unreadAlerts = alerts.filter(a => !a.is_read && !a.is_dismissed &&
      ["contract_expiring", "contract_expired", "payment_overdue"].includes(a.alert_type));
    if (unreadAlerts.length === 0) { toast({ title: "لا توجد تنبيهات لإرسالها" }); return; }
    let successCount = 0;
    for (const alert of unreadAlerts) {
      await sendEmailNotification(alert.id, alert.alert_type, alert.title, alert.message);
      successCount++;
    }
    toast({ title: "تم معالجة جميع الإشعارات", description: `تم معالجة ${successCount} إشعار` });
  };

  const filteredAlerts = alerts.filter(alert => {
    if (activeTab === "unread") return !alert.is_read && !alert.is_dismissed;
    if (activeTab === "dismissed") return alert.is_dismissed;
    return !alert.is_dismissed;
  });

  const unreadCount = alerts.filter(a => !a.is_read && !a.is_dismissed).length;
  const stats = {
    total: alerts.filter(a => !a.is_dismissed).length,
    unread: unreadCount,
    contractExpiring: alerts.filter(a => a.alert_type === "contract_expiring" && !a.is_dismissed).length,
    paymentOverdue: alerts.filter(a => a.alert_type === "payment_overdue" && !a.is_dismissed).length,
  };

  const tabs: { value: TabValue; label: string; count: number }[] = [
    { value: "all", label: "الكل", count: stats.total },
    { value: "unread", label: "غير مقروءة", count: stats.unread },
    { value: "dismissed", label: "المهمة", count: 0 },
  ];

  if (isLoading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in" style={{ fontFamily: "'Tajawal', sans-serif" }}>

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-100 flex items-center justify-center">
            <Bell className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-slate-800">التنبيهات</h1>
            <p className="text-slate-500 text-sm">إدارة تنبيهات النظام والإشعارات</p>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          <Button
            variant="default"
            onClick={() => generateAlertsMutation.mutate()}
            disabled={generateAlertsMutation.isPending}
            className="text-sm"
          >
            <RefreshCw className={`h-4 w-4 ${generateAlertsMutation.isPending ? "animate-spin" : ""}`} />
            فحص التنبيهات
          </Button>
          <Button variant="outline" onClick={sendAllEmailNotifications} disabled={sendingEmailIds.size > 0}>
            {sendingEmailIds.size > 0 ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            إرسال الإشعارات بالبريد
          </Button>
          {unreadCount > 0 && (
            <Button variant="outline" onClick={() => markAllAsReadMutation.mutate()} disabled={markAllAsReadMutation.isPending}>
              <CheckCheck className="h-4 w-4" />
              تحديد الكل كمقروء
            </Button>
          )}
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "إجمالي التنبيهات", value: stats.total, icon: Bell, iconBg: "bg-blue-100", iconColor: "text-blue-600", valueColor: "text-blue-600" },
          { label: "غير مقروءة", value: stats.unread, icon: BellOff, iconBg: "bg-slate-100", iconColor: "text-slate-500", valueColor: "text-slate-700" },
          { label: "عقود قارب على الانتهاء", value: stats.contractExpiring, icon: Calendar, iconBg: "bg-amber-100", iconColor: "text-amber-600", valueColor: "text-amber-600" },
          { label: "دفعات متأخرة", value: stats.paymentOverdue, icon: CreditCard, iconBg: "bg-red-100", iconColor: "text-red-600", valueColor: "text-red-600" },
        ].map((kpi, i) => (
          <div key={i} className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl ${kpi.iconBg} flex items-center justify-center shrink-0`}>
              <kpi.icon className={`h-5 w-5 ${kpi.iconColor}`} />
            </div>
            <div>
              <p className="text-xs text-slate-500 leading-snug">{kpi.label}</p>
              <p className={`text-3xl font-bold mt-0.5 ${kpi.valueColor}`}>{kpi.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Alerts List ── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">

        {/* Tab bar */}
        <div className="flex items-center gap-2 px-5 pt-5 pb-4 border-b border-slate-100">
          {tabs.map(tab => (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                activeTab === tab.value
                  ? "bg-blue-600 text-white shadow-[0_6px_16px_rgba(37,99,235,0.25)]"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
              {tab.count > 0 && (
                <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${
                  activeTab === tab.value ? "bg-white/20 text-white" : "bg-slate-200 text-slate-600"
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="divide-y divide-slate-50">
          {filteredAlerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Bell className="h-12 w-12 mb-4 opacity-30" />
              <p className="text-sm">لا توجد تنبيهات</p>
            </div>
          ) : (
            filteredAlerts.map(alert => {
              const config = ALERT_TYPE_CONFIG[alert.alert_type];
              const Icon = config.icon;
              const isNew = !alert.is_read && !alert.is_dismissed;

              return (
                <div
                  key={alert.id}
                  className={`flex items-center gap-4 px-5 py-4 hover:bg-slate-50/60 transition-colors border-r-4 ${
                    isNew ? config.rowBorder : "border-transparent"
                  }`}
                >
                  {/* Icon */}
                  <div className={`w-11 h-11 rounded-2xl ${config.iconBg} flex items-center justify-center shrink-0`}>
                    <Icon className={`h-5 w-5 ${config.iconColor}`} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <h4 className="font-bold text-slate-800 text-sm">{alert.title}</h4>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${config.badgeBg} ${config.badgeColor}`}>
                        {config.label}
                      </span>
                      {isNew && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-blue-100 text-blue-700">
                          جديد
                        </span>
                      )}
                    </div>
                    {alert.message && (
                      <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">
                        {formatAlertMessage(alert.message)}
                      </p>
                    )}
                  </div>

                  {/* Date */}
                  <div className="text-left shrink-0 hidden sm:block">
                    <p className="text-xs text-slate-500 font-medium">
                      {format(new Date(alert.created_at), "hh:mm a", { locale: ar })}
                    </p>
                    <p className="text-xs text-slate-400">
                      {format(new Date(alert.created_at), "dd MMMM yyyy", { locale: ar })}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    {isNew && (
                      <button
                        onClick={() => markAsReadMutation.mutate(alert.id)}
                        title="تحديد كمقروء"
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-green-50 hover:text-green-600 transition-colors"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    )}
                    {!alert.is_dismissed && (["contract_expiring", "contract_expired", "payment_overdue"] as AlertType[]).includes(alert.alert_type) && (
                      <button
                        onClick={() => sendEmailNotification(alert.id, alert.alert_type, alert.title, alert.message)}
                        disabled={sendingEmailIds.has(alert.id)}
                        title="إرسال بريد إلكتروني"
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-blue-50 hover:text-blue-600 transition-colors disabled:opacity-50"
                      >
                        {sendingEmailIds.has(alert.id) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                      </button>
                    )}
                    {!alert.is_dismissed && (
                      <button
                        onClick={() => dismissMutation.mutate(alert.id)}
                        title="تجاهل"
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-amber-50 hover:text-amber-600 transition-colors"
                      >
                        <BellOff className="h-4 w-4" />
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        onClick={() => deleteMutation.mutate(alert.id)}
                        title="حذف"
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
