import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Mail, Save, Loader2, Send, Key, ExternalLink, Eye, EyeOff, CheckCircle2, AlertCircle } from "lucide-react";

interface EmailSetting {
  id: string;
  setting_key: string;
  setting_value: string;
  description: string | null;
}

export default function EmailSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [recipientEmail, setRecipientEmail] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [senderName, setSenderName] = useState("");
  const [resendApiKey, setResendApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  const { data: settings = [], isLoading } = useQuery({
    queryKey: ["email_settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("email_settings")
        .select("*");
      if (error) throw error;
      return data as EmailSetting[];
    },
  });

  useEffect(() => {
    if (settings.length > 0) {
      const emailSetting = settings.find(s => s.setting_key === "recipient_email");
      const nameSetting = settings.find(s => s.setting_key === "recipient_name");
      const senderSetting = settings.find(s => s.setting_key === "sender_name");
      const apiKeySetting = settings.find(s => s.setting_key === "resend_api_key");

      if (emailSetting) setRecipientEmail(emailSetting.setting_value);
      if (nameSetting) setRecipientName(nameSetting.setting_value);
      if (senderSetting) setSenderName(senderSetting.setting_value);
      if (apiKeySetting) setResendApiKey(apiKeySetting.setting_value);
    }
  }, [settings]);

  const upsertSettingMutation = useMutation({
    mutationFn: async ({ key, value, description }: { key: string; value: string; description?: string }) => {
      // Try update first
      const { data: existing } = await supabase
        .from("email_settings")
        .select("id")
        .eq("setting_key", key)
        .single();

      if (existing) {
        const { error } = await supabase
          .from("email_settings")
          .update({ setting_value: value })
          .eq("setting_key", key);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("email_settings")
          .insert({ setting_key: key, setting_value: value, description: description || "" });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["email_settings"] });
    },
  });

  const handleSave = async () => {
    try {
      await Promise.all([
        upsertSettingMutation.mutateAsync({ key: "recipient_email", value: recipientEmail }),
        upsertSettingMutation.mutateAsync({ key: "recipient_name", value: recipientName }),
        upsertSettingMutation.mutateAsync({ key: "sender_name", value: senderName }),
        upsertSettingMutation.mutateAsync({ key: "resend_api_key", value: resendApiKey, description: "مفتاح Resend API للإرسال الصامت" }),
      ]);
      toast({ title: "تم حفظ إعدادات البريد الإلكتروني بنجاح" });
    } catch (error: any) {
      toast({
        title: "خطأ في حفظ الإعدادات",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleTestEmail = async () => {
    if (!recipientEmail) {
      toast({ title: "يرجى إدخال بريد المستلم أولاً", variant: "destructive" });
      return;
    }
    if (!resendApiKey) {
      toast({ title: "يرجى إدخال مفتاح Resend API أولاً", variant: "destructive" });
      return;
    }

    setIsTesting(true);
    try {
      const response = await supabase.functions.invoke("send-alert-email", {
        body: {
          alertType: "contract_expiring",
          recipientEmail,
          recipientName: recipientName || "مدير النظام",
          details: {
            tenantName: "اختبار",
            unitNumber: "101",
            buildingName: "مبنى تجريبي",
            expiryDate: new Date().toLocaleDateString("ar-SA"),
          },
        },
      });

      if (response.error) throw new Error(response.error.message);

      toast({
        title: "✅ تم إرسال البريد التجريبي بنجاح",
        description: `تم الإرسال إلى ${recipientEmail}`,
      });
    } catch (error: any) {
      toast({
        title: "فشل إرسال البريد التجريبي",
        description: error.message || "تحقق من مفتاح Resend API",
        variant: "destructive",
      });
    } finally {
      setIsTesting(false);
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

  const isApiKeySet = resendApiKey.length > 0;

  return (
    <div className="space-y-6">
      {/* API Key Setup Card */}
      <Card className={`border-2 ${isApiKeySet ? 'border-green-200 bg-green-50/30' : 'border-amber-200 bg-amber-50/30'}`}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Key className="h-5 w-5" />
            إعداد خدمة البريد (Resend)
            {isApiKeySet ? (
              <span className="flex items-center gap-1 text-sm font-normal text-green-600 mr-auto">
                <CheckCircle2 className="h-4 w-4" /> مُفعّل
              </span>
            ) : (
              <span className="flex items-center gap-1 text-sm font-normal text-amber-600 mr-auto">
                <AlertCircle className="h-4 w-4" /> غير مُفعّل
              </span>
            )}
          </CardTitle>
          <CardDescription>
            يستخدم النظام خدمة <strong>Resend</strong> المجانية لإرسال البريد الإلكتروني بشكل صامت (بدون فتح تطبيق البريد)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Instructions */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h4 className="font-semibold text-slate-700 text-sm">كيفية الحصول على مفتاح API:</h4>
            <ol className="list-decimal list-inside space-y-2 text-sm text-slate-600">
              <li>
                اذهب إلى موقع{" "}
                <a href="https://resend.com/signup" target="_blank" rel="noopener noreferrer"
                  className="text-blue-600 hover:underline inline-flex items-center gap-1">
                  resend.com/signup <ExternalLink className="h-3 w-3" />
                </a>
                {" "}وسجّل حساب مجاني
              </li>
              <li>بعد تسجيل الدخول، اذهب إلى <strong>API Keys</strong> من القائمة الجانبية</li>
              <li>اضغط على <strong>Create API Key</strong> وأنشئ مفتاحاً جديداً</li>
              <li>انسخ المفتاح والصقه في الحقل أدناه</li>
            </ol>
            <p className="text-xs text-slate-400 border-t border-slate-100 pt-2">
              ℹ️ الحساب المجاني يتيح إرسال 100 رسالة يومياً – كافية للاستخدام العادي.
              في الحساب المجاني، يمكن الإرسال فقط لبريدك المسجل في Resend.
            </p>
          </div>

          {/* API Key Input */}
          <div className="space-y-2">
            <Label htmlFor="resendApiKey">مفتاح Resend API</Label>
            <div className="relative">
              <Input
                id="resendApiKey"
                type={showApiKey ? "text" : "password"}
                placeholder="re_xxxxxxxxxxxxxxxxxxxxxxxxx"
                value={resendApiKey}
                onChange={(e) => setResendApiKey(e.target.value)}
                dir="ltr"
                className="pl-10"
              />
              <button
                type="button"
                onClick={() => setShowApiKey(!showApiKey)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              المفتاح يبدأ بـ <code className="bg-slate-100 px-1 rounded" dir="ltr">re_</code>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Recipient & Sender Settings Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            إعدادات المرسل والمستلم
          </CardTitle>
          <CardDescription>
            تخصيص بيانات إرسال واستقبال التنبيهات عبر البريد الإلكتروني
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="recipientEmail">البريد الإلكتروني للمستلم</Label>
              <Input
                id="recipientEmail"
                type="email"
                placeholder="admin@example.com"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                dir="ltr"
              />
              <p className="text-xs text-muted-foreground">
                البريد الإلكتروني الذي سيستقبل التنبيهات
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="recipientName">اسم المستلم</Label>
              <Input
                id="recipientName"
                placeholder="مدير النظام"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                الاسم الذي سيظهر في البريد الإلكتروني
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="senderName">اسم المرسل</Label>
              <Input
                id="senderName"
                placeholder="نظام إدارة المباني"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                الاسم الذي سيظهر كمرسل للبريد
              </p>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              onClick={handleSave}
              disabled={upsertSettingMutation.isPending}
            >
              {upsertSettingMutation.isPending ? (
                <Loader2 className="h-4 w-4 ml-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 ml-2" />
              )}
              حفظ الإعدادات
            </Button>

            <Button
              variant="outline"
              onClick={handleTestEmail}
              disabled={isTesting || !recipientEmail || !resendApiKey}
            >
              {isTesting ? (
                <Loader2 className="h-4 w-4 ml-2 animate-spin" />
              ) : (
                <Send className="h-4 w-4 ml-2" />
              )}
              إرسال بريد تجريبي
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
