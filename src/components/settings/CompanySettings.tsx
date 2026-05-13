import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Building2, Save, Loader2, Upload, X, Image } from "lucide-react";

interface CompanySettingsData {
  id?: string;
  company_name: string;
  company_name_en: string;
  logo_url: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  commercial_registration: string;
  tax_number: string;
}

const defaultSettings: CompanySettingsData = {
  company_name: "",
  company_name_en: "",
  logo_url: "",
  address: "",
  phone: "",
  email: "",
  website: "",
  commercial_registration: "",
  tax_number: "",
};

export default function CompanySettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<CompanySettingsData>(defaultSettings);
  const [isUploading, setIsUploading] = useState(false);

  const { data: settings, isLoading } = useQuery({
    queryKey: ["company_settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_settings")
        .select("*")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (settings) {
      setFormData({
        id: settings.id,
        company_name: settings.company_name || "",
        company_name_en: settings.company_name_en || "",
        logo_url: settings.logo_url || "",
        address: settings.address || "",
        phone: settings.phone || "",
        email: settings.email || "",
        website: settings.website || "",
        commercial_registration: settings.commercial_registration || "",
        tax_number: settings.tax_number || "",
      });
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: async (data: CompanySettingsData) => {
      if (data.id) {
        const { error } = await supabase
          .from("company_settings")
          .update({
            company_name: data.company_name,
            company_name_en: data.company_name_en,
            logo_url: data.logo_url,
            address: data.address,
            phone: data.phone,
            email: data.email,
            website: data.website,
            commercial_registration: data.commercial_registration,
            tax_number: data.tax_number,
          })
          .eq("id", data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("company_settings")
          .insert([{
            company_name: data.company_name,
            company_name_en: data.company_name_en,
            logo_url: data.logo_url,
            address: data.address,
            phone: data.phone,
            email: data.email,
            website: data.website,
            commercial_registration: data.commercial_registration,
            tax_number: data.tax_number,
          }]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company_settings"] });
      toast({ title: "تم حفظ بيانات الشركة بنجاح" });
    },
    onError: (error: any) => {
      toast({
        title: "خطأ في حفظ البيانات",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast({
        title: "خطأ",
        description: "يرجى اختيار ملف صورة",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: "خطأ",
        description: "حجم الصورة يجب أن يكون أقل من 2 ميجابايت",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `company-logo-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("company-assets")
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("company-assets")
        .getPublicUrl(fileName);

      setFormData((prev) => ({ ...prev, logo_url: urlData.publicUrl }));
      toast({ title: "تم رفع الشعار بنجاح" });
    } catch (error: any) {
      toast({
        title: "خطأ في رفع الشعار",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveLogo = () => {
    setFormData((prev) => ({ ...prev, logo_url: "" }));
  };

  const handleSave = () => {
    saveMutation.mutate(formData);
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
          <Building2 className="h-5 w-5" />
          بيانات الشركة / المكتب
        </CardTitle>
        <CardDescription>
          معلومات الشركة التي ستظهر في العقود والإيصالات والمستندات المطبوعة
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Logo Upload */}
        <div className="space-y-3">
          <Label>شعار الشركة</Label>
          <div className="flex items-start gap-4">
            {formData.logo_url ? (
              <div className="relative">
                <img
                  src={formData.logo_url}
                  alt="شعار الشركة"
                  className="h-24 w-24 object-contain rounded-lg border bg-background p-2"
                />
                <Button
                  variant="destructive"
                  size="icon"
                  className="absolute -top-2 -left-2 h-6 w-6"
                  onClick={handleRemoveLogo}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-lg border-2 border-dashed bg-muted">
                <Image className="h-8 w-8 text-muted-foreground" />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="logo-upload" className="cursor-pointer">
                <Button variant="outline" asChild disabled={isUploading}>
                  <span>
                    {isUploading ? (
                      <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4 ml-2" />
                    )}
                    {isUploading ? "جاري الرفع..." : "رفع شعار"}
                  </span>
                </Button>
              </Label>
              <input
                id="logo-upload"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleLogoUpload}
                disabled={isUploading}
              />
              <p className="text-xs text-muted-foreground">
                PNG أو JPG (حد أقصى 2 ميجابايت)
              </p>
            </div>
          </div>
        </div>

        {/* Company Names */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="company_name">اسم الشركة (بالعربية)</Label>
            <Input
              id="company_name"
              placeholder="مثال: شركة الأمان العقارية"
              value={formData.company_name}
              onChange={(e) => setFormData((prev) => ({ ...prev, company_name: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="company_name_en">اسم الشركة (بالإنجليزية)</Label>
            <Input
              id="company_name_en"
              placeholder="Example: Al-Aman Real Estate"
              value={formData.company_name_en}
              onChange={(e) => setFormData((prev) => ({ ...prev, company_name_en: e.target.value }))}
              dir="ltr"
            />
          </div>
        </div>

        {/* Contact Information */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="phone">رقم الهاتف</Label>
            <Input
              id="phone"
              placeholder="+968 XXXX XXXX"
              value={formData.phone}
              onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
              dir="ltr"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">البريد الإلكتروني</Label>
            <Input
              id="email"
              type="email"
              placeholder="info@company.com"
              value={formData.email}
              onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
              dir="ltr"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="website">الموقع الإلكتروني</Label>
          <Input
            id="website"
            placeholder="https://www.company.com"
            value={formData.website}
            onChange={(e) => setFormData((prev) => ({ ...prev, website: e.target.value }))}
            dir="ltr"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="address">العنوان</Label>
          <Textarea
            id="address"
            placeholder="العنوان الكامل للشركة"
            value={formData.address}
            onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
            rows={2}
          />
        </div>

        {/* Registration Numbers */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="commercial_registration">رقم السجل التجاري</Label>
            <Input
              id="commercial_registration"
              placeholder="XXXXXXXXXX"
              value={formData.commercial_registration}
              onChange={(e) => setFormData((prev) => ({ ...prev, commercial_registration: e.target.value }))}
              dir="ltr"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tax_number">الرقم الضريبي</Label>
            <Input
              id="tax_number"
              placeholder="XXXXXXXXXX"
              value={formData.tax_number}
              onChange={(e) => setFormData((prev) => ({ ...prev, tax_number: e.target.value }))}
              dir="ltr"
            />
          </div>
        </div>

        <Button
          onClick={handleSave}
          disabled={saveMutation.isPending}
          className="mt-4"
        >
          {saveMutation.isPending ? (
            <Loader2 className="h-4 w-4 ml-2 animate-spin" />
          ) : (
            <Save className="h-4 w-4 ml-2" />
          )}
          حفظ البيانات
        </Button>
      </CardContent>
    </Card>
  );
}
