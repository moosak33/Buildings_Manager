import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { ShieldCheck, Save, Loader2, Lock, Clock, AlertTriangle, Info } from "lucide-react";

interface SecuritySetting {
  id: string;
  setting_key: string;
  setting_value: string;
  setting_type: string;
  description: string | null;
}

export default function SecuritySettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [sessionTimeout, setSessionTimeout] = useState("60");
  const [maxLoginAttempts, setMaxLoginAttempts] = useState("5");
  const [passwordExpiryDays, setPasswordExpiryDays] = useState("90");
  const [require2FA, setRequire2FA] = useState(false);

  const { data: settings = [], isLoading } = useQuery({
    queryKey: ["system_settings", "security"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("*")
        .in("setting_key", [
          "session_timeout",
          "max_login_attempts",
          "password_expiry_days",
          "require_2fa",
        ]);
      if (error) throw error;
      return data as SecuritySetting[];
    },
  });

  useEffect(() => {
    if (settings.length > 0) {
      const timeout = settings.find((s) => s.setting_key === "session_timeout");
      const attempts = settings.find((s) => s.setting_key === "max_login_attempts");
      const expiry = settings.find((s) => s.setting_key === "password_expiry_days");
      const twoFA = settings.find((s) => s.setting_key === "require_2fa");

      if (timeout) setSessionTimeout(timeout.setting_value);
      if (attempts) setMaxLoginAttempts(attempts.setting_value);
      if (expiry) setPasswordExpiryDays(expiry.setting_value);
      if (twoFA) setRequire2FA(twoFA.setting_value === "true");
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
        updateMutation.mutateAsync({ key: "session_timeout", value: sessionTimeout }),
        updateMutation.mutateAsync({ key: "max_login_attempts", value: maxLoginAttempts }),
        updateMutation.mutateAsync({ key: "password_expiry_days", value: passwordExpiryDays }),
        updateMutation.mutateAsync({ key: "require_2fa", value: require2FA ? "true" : "false" }),
      ]);
      toast({ title: "تم حفظ إعدادات الأمان بنجاح" });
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
          <ShieldCheck className="h-5 w-5" />
          إعدادات الأمان
        </CardTitle>
        <CardDescription>
          إدارة إعدادات الأمان وحماية الحسابات
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">

        {/* Info banner */}
        <div className="flex gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-sm">
          <Info className="h-4 w-4 mt-0.5 shrink-0" />
          <p>
            تُحفظ هذه الإعدادات في قاعدة البيانات كمرجع للإدارة. إعدادات الجلسة ومحاولات
            الدخول يتحكم فيها Supabase من لوحة التحكم الخاصة به.
          </p>
        </div>

        {/* Session Settings */}
        <div className="space-y-4">
          <h3 className="font-medium flex items-center gap-2 text-sm">
            <Clock className="h-4 w-4" />
            إعدادات الجلسة
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="session_timeout">مهلة انتهاء الجلسة (بالدقائق)</Label>
              <Input
                id="session_timeout"
                type="number"
                min="5"
                max="480"
                value={sessionTimeout}
                onChange={(e) => setSessionTimeout(e.target.value)}
                dir="ltr"
              />
              <p className="text-xs text-muted-foreground">
                مرجع فقط — يُضبط من Supabase → Auth → JWT Expiry
              </p>
            </div>
          </div>
        </div>

        {/* Password Settings */}
        <div className="space-y-4">
          <h3 className="font-medium flex items-center gap-2 text-sm">
            <Lock className="h-4 w-4" />
            إعدادات كلمة المرور
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="max_login_attempts">الحد الأقصى لمحاولات تسجيل الدخول</Label>
              <Input
                id="max_login_attempts"
                type="number"
                min="3"
                max="10"
                value={maxLoginAttempts}
                onChange={(e) => setMaxLoginAttempts(e.target.value)}
                dir="ltr"
              />
              <p className="text-xs text-muted-foreground">
                مرجع فقط — يُضبط من Supabase → Auth Settings
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password_expiry_days">صلاحية كلمة المرور (بالأيام)</Label>
              <Input
                id="password_expiry_days"
                type="number"
                min="0"
                max="365"
                value={passwordExpiryDays}
                onChange={(e) => setPasswordExpiryDays(e.target.value)}
                dir="ltr"
              />
              <p className="text-xs text-muted-foreground">
                المدة قبل طلب تغيير كلمة المرور (0 = لا تنتهي)
              </p>
            </div>
          </div>
        </div>

        {/* Two-Factor Authentication */}
        <div className="space-y-4">
          <h3 className="font-medium flex items-center gap-2 text-sm">
            <AlertTriangle className="h-4 w-4" />
            المصادقة الثنائية (2FA)
          </h3>
          <div className="flex items-center justify-between p-4 rounded-lg bg-muted">
            <div className="space-y-1">
              <Label htmlFor="require_2fa" className="font-medium">
                تفعيل المصادقة الثنائية
              </Label>
              <p className="text-xs text-muted-foreground">
                إلزام جميع المستخدمين باستخدام المصادقة الثنائية
              </p>
            </div>
            <Switch
              id="require_2fa"
              checked={require2FA}
              onCheckedChange={setRequire2FA}
            />
          </div>
          <p className="text-sm text-amber-600 bg-amber-50 dark:bg-amber-950/50 p-3 rounded-lg flex gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            تفعيل 2FA يتطلب ضبطه من لوحة Supabase أولاً (Authentication → MFA).
            هذا الإعداد يُسجَّل كمرجع ولا يُطبَّق تلقائياً.
          </p>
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
