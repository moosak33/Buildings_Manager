import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface AlertEmailRequest {
  alertType: "contract_expiring" | "payment_overdue" | "contract_expired";
  recipientEmail: string;
  recipientName: string;
  details: {
    unitNumber?: string;
    buildingName?: string;
    tenantName?: string;
    expiryDate?: string;
    amount?: number;
    dueDate?: string;
  };
}

const getEmailContent = (alertType: string, details: any, recipientName: string, currencyLabel: string) => {
  const templates: Record<string, { subject: string; html: string }> = {
    contract_expiring: {
      subject: "تنبيه: عقد إيجار قارب على الانتهاء",
      html: `
        <div dir="rtl" style="font-family: Arial, sans-serif; padding: 20px;">
          <h2 style="color: #1a56db;">تنبيه انتهاء عقد</h2>
          <p>مرحباً ${recipientName}،</p>
          <p>نود إعلامكم بأن عقد الإيجار التالي سينتهي قريباً:</p>
          <ul>
            <li><strong>المبنى:</strong> ${details.buildingName || "غير محدد"}</li>
            <li><strong>الوحدة:</strong> ${details.unitNumber || "غير محدد"}</li>
            <li><strong>المستأجر:</strong> ${details.tenantName || "غير محدد"}</li>
            <li><strong>تاريخ الانتهاء:</strong> ${details.expiryDate || "غير محدد"}</li>
          </ul>
          <p>يرجى اتخاذ الإجراءات اللازمة لتجديد العقد أو إنهائه.</p>
          <p>مع تحيات،<br/>نظام إدارة المباني</p>
        </div>
      `,
    },
    contract_expired: {
      subject: "تنبيه: عقد إيجار منتهي",
      html: `
        <div dir="rtl" style="font-family: Arial, sans-serif; padding: 20px;">
          <h2 style="color: #dc2626;">تنبيه عقد منتهي</h2>
          <p>مرحباً ${recipientName}،</p>
          <p>نود إعلامكم بأن عقد الإيجار التالي قد انتهى:</p>
          <ul>
            <li><strong>المبنى:</strong> ${details.buildingName || "غير محدد"}</li>
            <li><strong>الوحدة:</strong> ${details.unitNumber || "غير محدد"}</li>
            <li><strong>المستأجر:</strong> ${details.tenantName || "غير محدد"}</li>
            <li><strong>تاريخ الانتهاء:</strong> ${details.expiryDate || "غير محدد"}</li>
          </ul>
          <p>يرجى اتخاذ الإجراءات اللازمة.</p>
          <p>مع تحيات،<br/>نظام إدارة المباني</p>
        </div>
      `,
    },
    payment_overdue: {
      subject: "تنبيه: دفعة متأخرة",
      html: `
        <div dir="rtl" style="font-family: Arial, sans-serif; padding: 20px;">
          <h2 style="color: #ea580c;">تنبيه دفعة متأخرة</h2>
          <p>مرحباً ${recipientName}،</p>
          <p>نود إعلامكم بوجود دفعة متأخرة:</p>
          <ul>
            <li><strong>المستأجر:</strong> ${details.tenantName || "غير محدد"}</li>
            <li><strong>المبلغ:</strong> ${details.amount?.toLocaleString() || 0} ${currencyLabel}</li>
            <li><strong>تاريخ الاستحقاق:</strong> ${details.dueDate || "غير محدد"}</li>
          </ul>
          <p>يرجى متابعة الدفعة مع المستأجر.</p>
          <p>مع تحيات،<br/>نظام إدارة المباني</p>
        </div>
      `,
    },
  };

  return templates[alertType] || templates.contract_expiring;
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authentication check - require valid JWT token
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized - Missing or invalid authorization header" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Create client with user's auth context for validation
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Validate the JWT token and verify the user still exists
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await authClient.auth.getUser(token);

    if (userError || !userData?.user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized - Invalid token" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const userId = userData.user.id;
    console.log(`Email sending requested by user: ${userId}`);

    const { alertType, recipientEmail, recipientName, details }: AlertEmailRequest =
      await req.json();

    // Use service role to read settings
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Fetch Resend API key from email_settings (fallback to env var)
    const { data: apiKeySetting } = await supabase
      .from('email_settings')
      .select('setting_value')
      .eq('setting_key', 'resend_api_key')
      .single();

    const resendApiKey = apiKeySetting?.setting_value || Deno.env.get("RESEND_API_KEY") || "";

    if (!resendApiKey) {
      return new Response(
        JSON.stringify({ error: "لم يتم تعيين مفتاح Resend API. يرجى إضافته في إعدادات البريد الإلكتروني." }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Fetch system currency
    const { data: currencySetting } = await supabase
      .from('system_settings')
      .select('setting_value')
      .eq('setting_key', 'currency')
      .single()
    
    const currencyCode = currencySetting?.setting_value || 'OMR'
    const currencyLabels: Record<string, string> = {
      OMR: "ريال عماني",
      SAR: "ريال سعودي",
      AED: "درهم",
      KWD: "دينار كويتي",
      BHD: "دينار بحريني",
      QAR: "ريال قطري",
      USD: "دولار",
    };
    const currencyLabel = currencyLabels[currencyCode] || currencyCode;

    // Fetch sender name from email_settings
    const { data: senderSetting } = await supabase
      .from('email_settings')
      .select('setting_value')
      .eq('setting_key', 'sender_name')
      .single();
    const senderName = senderSetting?.setting_value || "نظام إدارة المباني";

    const { subject, html } = getEmailContent(alertType, details, recipientName, currencyLabel);

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: `${senderName} <onboarding@resend.dev>`,
        to: [recipientEmail],
        subject,
        html,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || "Failed to send email");
    }

    console.log("Email sent successfully:", data);

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    // Log full error details server-side for debugging
    console.error("Error sending email:", error);
    // Return generic message to client to avoid leaking internal details
    return new Response(
      JSON.stringify({ error: "Failed to send email. Please try again or contact support." }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
