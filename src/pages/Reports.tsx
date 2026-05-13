import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSystemSettings } from "@/hooks/useSystemSettings";
import { formatCurrency } from "@/lib/formatters";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Building2, Users, FileText, CreditCard, TrendingUp, Home, Download, Loader2, FileWarning, DoorClosed, DoorOpen, Wrench } from "lucide-react";
import TenantDetailedReport from "@/components/reports/TenantDetailedReport";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { ar } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { useCompanySettings } from "@/hooks/useCompanySettings";
import { PAYMENT_STATUS_LABELS, UNIT_STATUS_LABELS, UNIT_TYPE_LABELS } from "@/types";
import * as XLSX from "xlsx";
import html2canvas from "html2canvas";

const CHART_COLORS = {
  green: '#22C55E',
  amber: '#F59E0B',
  red: '#EF4444',
  blue: '#2563EB',
  sky: '#38BDF8',
  violet: '#8B5CF6',
};

const tooltipStyle = {
  backgroundColor: '#fff',
  border: '1px solid #E2E8F0',
  borderRadius: '14px',
  boxShadow: '0 10px 30px rgba(15,23,42,0.10)',
  direction: 'rtl' as const,
  padding: '10px 14px',
  fontSize: '13px',
};

export default function Reports() {
  const { toast } = useToast();
  const { data: companySettings } = useCompanySettings();
  const { currency } = useSystemSettings();
  const [selectedBuilding, setSelectedBuilding] = useState<string>("all");
  const [selectedContractStatus, setSelectedContractStatus] = useState<string>("all");
  const [selectedPeriod, setSelectedPeriod] = useState<string>("6");
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const chart1Ref = useRef<HTMLDivElement>(null);
  const chart2Ref = useRef<HTMLDivElement>(null);
  const chart3Ref = useRef<HTMLDivElement>(null);
  const chart4Ref = useRef<HTMLDivElement>(null);

  // Fetch buildings
  const { data: buildings = [] } = useQuery({
    queryKey: ["buildings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("buildings").select("*");
      if (error) throw error;
      return data;
    },
  });

  // Fetch units
  const { data: units = [] } = useQuery({
    queryKey: ["units"],
    queryFn: async () => {
      const { data, error } = await supabase.from("units").select("*");
      if (error) throw error;
      return data;
    },
  });

  // Fetch contracts
  const { data: contracts = [] } = useQuery({
    queryKey: ["contracts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("contracts").select("*");
      if (error) throw error;
      return data;
    },
  });

  // Fetch payments
  const { data: payments = [] } = useQuery({
    queryKey: ["payments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payments").select("*");
      if (error) throw error;
      return data;
    },
  });

  // Fetch tenants
  const { data: tenants = [] } = useQuery({
    queryKey: ["tenants"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tenants").select("*");
      if (error) throw error;
      return data;
    },
  });

  // Filter units by building
  const filteredUnits = selectedBuilding === "all" 
    ? units 
    : units.filter((u: any) => u.building_id === selectedBuilding);

  // Filter contracts by selected building and status
  const filteredContracts = contracts.filter((c: any) => {
    let match = true;
    
    if (selectedBuilding !== "all") {
      const unit = units.find((u: any) => u.id === c.unit_id);
      if (unit?.building_id !== selectedBuilding) match = false;
    }
    
    if (selectedContractStatus !== "all") {
      const endDate = new Date(c.end_date);
      const now = new Date();
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(now.getDate() + 30);

      const isExpired = !c.is_active || endDate < now;
      const isExpiringSoon = c.is_active && endDate >= now && endDate <= thirtyDaysFromNow;

      if (selectedContractStatus === "active" && isExpired) match = false;
      if (selectedContractStatus === "expired" && !isExpired) match = false;
      if (selectedContractStatus === "expiring_soon" && !isExpiringSoon) match = false;
    }
    
    return match;
  });

  // Filter payments by selected building contracts
  const filteredPayments = selectedBuilding === "all" && selectedContractStatus === "all"
    ? payments
    : payments.filter((p: any) => {
        return filteredContracts.some((c: any) => c.id === p.contract_id);
      });

  // Filter tenants by selected building contracts
  const filteredTenants = selectedBuilding === "all" && selectedContractStatus === "all"
    ? tenants
    : tenants.filter((t: any) => {
        return filteredContracts.some((c: any) => c.tenant_id === t.id);
      });

  const totalUnits = filteredUnits.length;
  const rentedUnits = filteredUnits.filter((u: any) => u.status === "rented").length;
  const vacantUnits = filteredUnits.filter((u: any) => u.status === "vacant").length;
  const maintenanceUnits = filteredUnits.filter((u: any) => u.status === "maintenance").length;
  const occupancyRate = totalUnits > 0 ? ((rentedUnits / totalUnits) * 100).toFixed(1) : 0;

  // Unit status distribution
  const unitStatusData = [
    { name: "مؤجرة", value: rentedUnits, color: CHART_COLORS.green },
    { name: "شاغرة", value: vacantUnits, color: CHART_COLORS.amber },
    { name: "صيانة", value: maintenanceUnits, color: CHART_COLORS.violet },
  ];

  // Monthly revenue data
  const monthCount = parseInt(selectedPeriod);
  const monthlyRevenueData = Array.from({ length: monthCount }, (_, i) => {
    const date = subMonths(new Date(), monthCount - 1 - i);
    const monthStart = startOfMonth(date);
    const monthEnd = endOfMonth(date);
    
    const monthPayments = payments.filter((p: any) => {
      const paymentDate = new Date(p.payment_date);
      return paymentDate >= monthStart && paymentDate <= monthEnd && p.status === "paid";
    });

    const total = monthPayments.reduce((sum: number, p: any) => sum + parseFloat(p.amount), 0);
    
    return {
      month: format(date, "MMM", { locale: ar }),
      revenue: total,
    };
  });

  // Payment status distribution
  const paidPayments = filteredPayments.filter((p: any) => p.status === "paid").length;
  const pendingPayments = filteredPayments.filter((p: any) => p.status === "pending").length;
  const overduePayments = filteredPayments.filter((p: any) => p.status === "overdue").length;

  const paymentStatusData = [
    { name: "مدفوعة", value: paidPayments, color: CHART_COLORS.green },
    { name: "معلقة", value: pendingPayments, color: CHART_COLORS.amber },
    { name: "متأخرة", value: overduePayments, color: CHART_COLORS.red },
  ];

  // Building revenue comparison
  const buildingRevenueData = buildings.map((building: any) => {
    const buildingUnits = units.filter((u: any) => u.building_id === building.id);
    const buildingContracts = contracts.filter((c: any) => 
      buildingUnits.some((u: any) => u.id === c.unit_id)
    );
    const buildingPayments = payments.filter((p: any) =>
      buildingContracts.some((c: any) => c.id === p.contract_id) && p.status === "paid"
    );
    const totalRevenue = buildingPayments.reduce((sum: number, p: any) => sum + parseFloat(p.amount), 0);
    
    return {
      name: building.name,
      revenue: totalRevenue,
    };
  });

  // Total revenue
  const totalRevenue = filteredPayments
    .filter((p: any) => p.status === "paid")
    .reduce((sum: number, p: any) => sum + parseFloat(p.amount), 0);

  // Contracts stats
  const activeContracts = filteredContracts.filter((c: any) => c.is_active).length;
  const expiredContracts = filteredContracts.filter((c: any) => !c.is_active || new Date(c.end_date) < new Date()).length;

  const chartConfig = {
    revenue: { label: "الإيرادات", color: "hsl(var(--primary))" },
  };

  // Export to Excel
  const exportToExcel = () => {
    const workbook = XLSX.utils.book_new();
    
    // 1. Summary sheet
    const summaryData = [
      { "البند": "إجمالي الإيرادات", "القيمة": formatCurrency(totalRevenue, currency) },
      { "البند": "نسبة الإشغال", "القيمة": `${occupancyRate}%` },
      { "البند": "العقود النشطة", "القيمة": activeContracts },
      { "البند": "المستأجرين", "القيمة": tenants.length },
      { "البند": "إجمالي الدفعات", "القيمة": filteredPayments.length },
    ];
    const summarySheet = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(workbook, summarySheet, "ملخص الإحصائيات");

    // 2. Revenue sheet
    const revenueSheet = XLSX.utils.json_to_sheet(monthlyRevenueData.map(d => ({
      "الشهر": d.month,
      "الإيرادات": d.revenue
    })));
    XLSX.utils.book_append_sheet(workbook, revenueSheet, "الإيرادات الشهرية");

    // 3. Buildings sheet
    const buildingsSheet = XLSX.utils.json_to_sheet(buildingRevenueData.map(d => ({
      "المبنى": d.name,
      "الإيرادات": d.revenue
    })));
    XLSX.utils.book_append_sheet(workbook, buildingsSheet, "إيرادات المباني");

    // 4. Payments sheet (Detailed)
    const paymentsSheetData = filteredPayments.map((p: any) => {
      const contract = contracts.find((c: any) => c.id === p.contract_id);
      const tenant = contract ? tenants.find((t: any) => t.id === contract.tenant_id) : null;
      const unit = contract ? units.find((u: any) => u.id === contract.unit_id) : null;
      const building = unit ? buildings.find((b: any) => b.id === unit.building_id) : null;

      return {
        "رقم الإيصال": p.receipt_number || p.id.substring(0, 8),
        "التاريخ": p.payment_date ? format(new Date(p.payment_date), "yyyy-MM-dd") : '',
        "المبنى": building?.name || '-',
        "الوحدة": unit?.unit_number || '-',
        "المستأجر": tenant?.full_name || '-',
        "المبلغ": p.amount,
        "الحالة": PAYMENT_STATUS_LABELS[p.status as keyof typeof PAYMENT_STATUS_LABELS] || p.status,
        "ملاحظات": p.notes || ''
      };
    });
    const paymentsSheet = XLSX.utils.json_to_sheet(paymentsSheetData);
    XLSX.utils.book_append_sheet(workbook, paymentsSheet, "سجل الدفعات");

    // 5. Contracts sheet (Detailed)
    const contractsSheetData = filteredContracts.map((c: any) => {
      const tenant = tenants.find((t: any) => t.id === c.tenant_id);
      const unit = units.find((u: any) => u.id === c.unit_id);
      const building = unit ? buildings.find((b: any) => b.id === unit.building_id) : null;

      return {
        "رقم العقد": c.id.substring(0, 8),
        "المبنى": building?.name || '-',
        "الوحدة": unit?.unit_number || '-',
        "المستأجر": tenant?.full_name || '-',
        "تاريخ البداية": c.start_date ? format(new Date(c.start_date), "yyyy-MM-dd") : '',
        "تاريخ النهاية": c.end_date ? format(new Date(c.end_date), "yyyy-MM-dd") : '',
        "القيمة الشهرية": c.monthly_rent,
        "المدة (أشهر)": c.duration_months,
        "الحالة": c.is_active ? 'نشط' : 'منتهي'
      };
    });
    const contractsSheet = XLSX.utils.json_to_sheet(contractsSheetData);
    XLSX.utils.book_append_sheet(workbook, contractsSheet, "سجل العقود");

    // 6. Tenants sheet (Detailed)
    const tenantsSheetData = tenants.map((t: any) => ({
      "الاسم": t.full_name,
      "رقم الهوية": t.id_number || '-',
      "رقم الهاتف": t.phone || '-',
      "البريد الإلكتروني": t.email || '-',
      "للتواصل للضرورة": t.emergency_contact || '-',
      "تاريخ الإضافة": t.created_at ? format(new Date(t.created_at), "yyyy-MM-dd") : '',
    }));
    const tenantsSheet = XLSX.utils.json_to_sheet(tenantsSheetData);
    XLSX.utils.book_append_sheet(workbook, tenantsSheet, "المستأجرين");

    // 7. Units sheet (Detailed)
    const unitsSheetData = units.map((u: any) => {
      const building = buildings.find((b: any) => b.id === u.building_id);
      return {
        "المبنى": building?.name || '-',
        "رقم الوحدة": u.unit_number,
        "النوع": UNIT_TYPE_LABELS[u.unit_type as keyof typeof UNIT_TYPE_LABELS] || u.unit_type,
        "الحالة": UNIT_STATUS_LABELS[u.status as keyof typeof UNIT_STATUS_LABELS] || u.status,
        "المساحة": u.area || '-',
        "الطابق": u.floor || '-',
        "القيمة الإيجارية": u.monthly_rent || 0
      };
    });
    const unitsSheet = XLSX.utils.json_to_sheet(unitsSheetData);
    XLSX.utils.book_append_sheet(workbook, unitsSheet, "حالة الوحدات");

    XLSX.writeFile(workbook, `تقرير_نظام_إدارة_المباني_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
    toast({ title: "تم تصدير التقرير بنجاح" });
  };

  // Export to PDF using iframe for Arabic support
  const exportToPDF = async () => {
    setIsExportingPDF(true);
    toast({ title: "جاري تحضير التقرير مع الرسومات البيانية، يرجى الانتظار...", duration: 4000 });
    
    try {
      let chart1Img = '', chart2Img = '', chart3Img = '', chart4Img = '';
      const captureOptions = { scale: 2, logging: false, backgroundColor: null };
      
      if (chart1Ref.current) {
        const canvas1 = await html2canvas(chart1Ref.current, captureOptions);
        chart1Img = canvas1.toDataURL('image/png');
      }
      if (chart2Ref.current) {
        const canvas2 = await html2canvas(chart2Ref.current, captureOptions);
        chart2Img = canvas2.toDataURL('image/png');
      }
      if (chart3Ref.current) {
        const canvas3 = await html2canvas(chart3Ref.current, captureOptions);
        chart3Img = canvas3.toDataURL('image/png');
      }
      if (chart4Ref.current) {
        const canvas4 = await html2canvas(chart4Ref.current, captureOptions);
        chart4Img = canvas4.toDataURL('image/png');
      }

      const htmlContent = `
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap" rel="stylesheet">
          <title>التقرير المالي الشامل</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body {
              font-family: 'Cairo', sans-serif; direction: rtl; padding: 40px;
              background: white; color: #1a1a1a; line-height: 1.7;
            }
            .company-header {
              display: flex; align-items: center; gap: 20px;
              padding-bottom: 24px; border-bottom: 2px solid #e2e8f0; margin-bottom: 28px;
            }
            .company-logo { width: 90px; height: 90px; object-fit: contain; border-radius: 8px; }
            .company-details h1 { font-size: 24px; font-weight: 700; color: #0f172a; margin-bottom: 4px; }
            .company-details p { font-size: 12px; color: #64748b; margin-bottom: 2px; }
            .report-banner {
              background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%);
              border-radius: 12px; padding: 24px 32px; text-align: center;
              color: white; margin-bottom: 28px;
            }
            .report-banner h2 { font-size: 26px; font-weight: 700; margin-bottom: 6px; }
            .report-banner p { font-size: 13px; opacity: 0.85; }
            .summary-grid {
              display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 32px;
            }
            .summary-card {
              background: linear-gradient(135deg, #10b981 0%, #059669 100%);
              border-radius: 12px; padding: 20px; text-align: center; color: white;
            }
            .summary-card.blue { background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); }
            .summary-card.purple { background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%); }
            .summary-card.orange { background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); }
            .summary-value { font-size: 24px; font-weight: 700; margin-bottom: 4px; }
            .summary-label { font-size: 13px; opacity: 0.9; }
            .charts-grid {
              display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 32px;
            }
            .chart-box {
              border: 1px solid #e5e7eb; border-radius: 12px; padding: 20px; text-align: center;
              background: #fafafa;
            }
            .chart-box h3 { margin-bottom: 12px; font-size: 16px; color: #1f2937; }
            .chart-box img { max-width: 100%; height: auto; min-height: 280px; width: 100%; object-fit: contain; }
            .section { margin-bottom: 32px; }
            .section-title {
              font-size: 18px; font-weight: 700; color: #1a1a1a; padding-bottom: 12px;
              border-bottom: 2px solid #e5e7eb; margin-bottom: 16px;
            }
            table { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 14px; }
            th { background: #10b981; color: white; padding: 10px; text-align: right; }
            td { padding: 10px; border-bottom: 1px solid #e5e7eb; }
            tr:nth-child(even) { background: #f9fafb; }
            .footer {
              margin-top: 48px; padding-top: 24px; border-top: 2px solid #e5e7eb;
              text-align: center; color: #666; font-size: 12px;
            }
            @media print {
              body { padding: 20px; }
              .charts-grid { grid-template-columns: 1fr; page-break-inside: auto; }
              .chart-box { margin-bottom: 24px; page-break-inside: avoid; }
              .chart-box img { height: auto; max-height: 400px; width: 100%; object-fit: contain; }
            }
          </style>
        </head>
        <body>
          <div class="company-header">
            ${companySettings?.logo_url ? `<img src="${companySettings.logo_url}" class="company-logo" alt="Logo" />` : `<div style="width:90px;height:90px;border-radius:8px;background:#dbeafe;display:flex;align-items:center;justify-content:center;font-size:28px">🏢</div>`}
            <div class="company-details">
              <h1>${companySettings?.company_name || 'نظام إدارة المباني'}</h1>
              ${companySettings?.address ? `<p>📍 ${companySettings.address}</p>` : ''}
              ${companySettings?.phone ? `<p>📞 ${companySettings.phone}</p>` : ''}
              ${companySettings?.email ? `<p>✉️ ${companySettings.email}</p>` : ''}
            </div>
          </div>

          <div class="report-banner">
            <h2>التقرير المالي والإحصائي الشامل</h2>
            <p>تاريخ التقرير: ${format(new Date(), "d MMMM yyyy", { locale: ar })}</p>
          </div>

          <div class="summary-grid">
            <div class="summary-card">
              <div class="summary-value">${formatCurrency(totalRevenue, currency)}</div>
              <div class="summary-label">إجمالي الإيرادات</div>
            </div>
            <div class="summary-card blue">
              <div class="summary-value">${occupancyRate}%</div>
              <div class="summary-label">نسبة الإشغال</div>
            </div>
            <div class="summary-card purple">
              <div class="summary-value">${activeContracts}</div>
              <div class="summary-label">العقود النشطة</div>
            </div>
            <div class="summary-card orange">
              <div class="summary-value">${tenants.length}</div>
              <div class="summary-label">المستأجرين</div>
            </div>
          </div>

          <div class="section">
            <h3 class="section-title">الرسومات البيانية للإيرادات</h3>
            <div class="charts-grid">
              ${chart1Img ? `
              <div class="chart-box">
                <h3>الإيرادات الشهرية</h3>
                <img src="${chart1Img}" alt="الإيرادات الشهرية" />
              </div>` : ''}
              ${chart4Img ? `
              <div class="chart-box">
                <h3>إيرادات المباني</h3>
                <img src="${chart4Img}" alt="إيرادات المباني" />
              </div>` : ''}
            </div>
          </div>

          <div class="section">
            <h3 class="section-title">الإحصائيات التشغيلية</h3>
            <div class="charts-grid">
              ${chart2Img ? `
              <div class="chart-box">
                <h3>حالة الوحدات</h3>
                <img src="${chart2Img}" alt="حالة الوحدات" />
              </div>` : ''}
              ${chart3Img ? `
              <div class="chart-box">
                <h3>حالة المدفوعات</h3>
                <img src="${chart3Img}" alt="حالة المدفوعات" />
              </div>` : ''}
            </div>
          </div>

          <div class="section">
            <h3 class="section-title">بيانات إيرادات المباني</h3>
            <table>
              <thead>
                <tr>
                  <th>المبنى</th>
                  <th>الإيرادات المسجلة</th>
                  <th>الوحدات المؤجرة</th>
                  <th>نسبة الإشغال</th>
                </tr>
              </thead>
              <tbody>
                ${buildings.map((building: any) => {
                  const bRevenue = buildingRevenueData.find(d => d.name === building.name)?.revenue || 0;
                  const bUnits = units.filter((u: any) => u.building_id === building.id);
                  const bRented = bUnits.filter((u: any) => u.status === "rented").length;
                  const bRate = bUnits.length > 0 ? ((bRented / bUnits.length) * 100).toFixed(0) : 0;
                  return `
                    <tr>
                      <td><strong>${building.name}</strong></td>
                      <td>${formatCurrency(bRevenue, currency)}</td>
                      <td>${bRented} من ${bUnits.length}</td>
                      <td>${bRate}%</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <div class="footer">
            <p>تم إنشاء هذا التقرير تلقائياً بواسطة ${companySettings?.company_name || 'نظام إدارة المباني'}</p>
            <p>تاريخ الطباعة: ${format(new Date(), "yyyy/MM/dd HH:mm")}</p>
          </div>
        </body>
        </html>
      `;

      const iframe = document.createElement('iframe');
      iframe.style.position = 'absolute';
      iframe.style.left = '-9999px';
      iframe.style.width = '210mm';
      iframe.style.height = '297mm';
      document.body.appendChild(iframe);

      const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
      if (iframeDoc) {
        iframeDoc.open();
        iframeDoc.write(htmlContent);
        iframeDoc.close();

        iframe.onload = () => {
          setTimeout(() => {
            iframe.contentWindow?.print();
            setTimeout(() => {
              document.body.removeChild(iframe);
              setIsExportingPDF(false);
            }, 1000);
          }, 1000); // Give images time to render in iframe
        };
      } else {
        throw new Error("Cannot access iframe");
      }
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast({ title: "حدث خطأ أثناء الطباعة", variant: "destructive" });
      setIsExportingPDF(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">التقارير</h1>
          <p className="text-muted-foreground">تقارير شاملة عن الإيجارات والمدفوعات</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportToExcel}>
            <Download className="h-4 w-4 ml-2" />
            Excel
          </Button>
          <Button variant="outline" onClick={exportToPDF} disabled={isExportingPDF}>
            {isExportingPDF ? (
              <Loader2 className="h-4 w-4 ml-2 animate-spin" />
            ) : (
              <Download className="h-4 w-4 ml-2" />
            )}
            PDF
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-4 flex-wrap">
        <Select value={selectedBuilding} onValueChange={setSelectedBuilding}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="جميع المباني" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">جميع المباني</SelectItem>
            {buildings.map((building: any) => (
              <SelectItem key={building.id} value={building.id}>
                {building.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={selectedContractStatus} onValueChange={setSelectedContractStatus}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="حالة العقود" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">جميع العقود</SelectItem>
            <SelectItem value="active">العقود النشطة</SelectItem>
            <SelectItem value="expired">العقود المنتهية</SelectItem>
            <SelectItem value="expiring_soon">تنتهي قريباً (30 يوم)</SelectItem>
          </SelectContent>
        </Select>

        <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="الفترة الزمنية" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="3">آخر 3 أشهر</SelectItem>
            <SelectItem value="6">آخر 6 أشهر</SelectItem>
            <SelectItem value="12">آخر 12 شهر</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">إجمالي الإيرادات</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totalRevenue, currency)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">نسبة الإشغال</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{occupancyRate}%</div>
            <p className="text-xs text-muted-foreground">
              {rentedUnits} من {totalUnits} وحدة
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">الوحدات المؤجرة</CardTitle>
            <DoorClosed className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{rentedUnits}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">الوحدات الشاغرة</CardTitle>
            <DoorOpen className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{vacantUnits}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">العقود النشطة</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeContracts}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">عقود منتهية</CardTitle>
            <FileWarning className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{expiredContracts}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">المستأجرين</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{filteredTenants.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">وحدات تحت الصيانة</CardTitle>
            <Wrench className="h-4 w-4 text-info" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{maintenanceUnits}</div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Monthly Revenue Chart */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
          <div className="flex items-center justify-end gap-2 px-6 pt-6 pb-2">
            <h2 className="font-bold text-slate-800">الإيرادات الشهرية</h2>
            <TrendingUp className="h-4 w-4 text-blue-600" />
          </div>
          <div className="px-4 pb-6">
            <div className="h-[300px]" dir="ltr" ref={chart1Ref}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyRevenueData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="month" reversed tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis orientation="right" tickFormatter={(v) => `${(v / 1000).toFixed(0)}ك`} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(value: number) => [formatCurrency(value, currency), 'الإيرادات']} contentStyle={tooltipStyle} />
                  <Bar dataKey="revenue" fill={CHART_COLORS.blue} radius={[8, 8, 0, 0]} barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Unit Status Pie Chart */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
          <div className="flex items-center justify-end gap-2 px-6 pt-6 pb-2">
            <h2 className="font-bold text-slate-800">حالة الوحدات</h2>
            <Home className="h-4 w-4 text-blue-600" />
          </div>
          <div className="px-4 pb-6">
            <div className="h-[300px]" ref={chart2Ref}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={unitStatusData}
                    cx="50%" cy="45%"
                    innerRadius={55} outerRadius={90}
                    paddingAngle={4}
                    dataKey="value"
                    strokeWidth={2} stroke="#fff"
                    label={({ cx, cy, midAngle, outerRadius: or, name, value }) => {
                      const RADIAN = Math.PI / 180;
                      const radius = or + 28;
                      const x = cx + radius * Math.cos(-midAngle * RADIAN);
                      const y = cy + radius * Math.sin(-midAngle * RADIAN);
                      return (
                        <text x={x} y={y} fill="#64748B" fontSize={11} fontWeight={600} textAnchor="middle" dominantBaseline="central">
                          {`${name}: ${value}`}
                        </text>
                      );
                    }}
                    labelLine={{ strokeWidth: 1, stroke: '#CBD5E1' }}
                  >
                    {unitStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => [`${value} وحدة`]} contentStyle={tooltipStyle} />
                  <Legend verticalAlign="bottom" height={30} formatter={(v: string) => <span className="text-sm text-slate-600 mx-1">{v}</span>} iconType="circle" iconSize={10} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Payment Status Pie Chart */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
          <div className="flex items-center justify-end gap-2 px-6 pt-6 pb-2">
            <h2 className="font-bold text-slate-800">حالة المدفوعات</h2>
            <CreditCard className="h-4 w-4 text-blue-600" />
          </div>
          <div className="px-4 pb-6">
            <div className="h-[300px]" ref={chart3Ref}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentStatusData}
                    cx="50%" cy="45%"
                    innerRadius={55} outerRadius={90}
                    paddingAngle={4}
                    dataKey="value"
                    strokeWidth={2} stroke="#fff"
                    label={({ cx, cy, midAngle, outerRadius: or, name, value }) => {
                      const RADIAN = Math.PI / 180;
                      const radius = or + 28;
                      const x = cx + radius * Math.cos(-midAngle * RADIAN);
                      const y = cy + radius * Math.sin(-midAngle * RADIAN);
                      return (
                        <text x={x} y={y} fill="#64748B" fontSize={11} fontWeight={600} textAnchor="middle" dominantBaseline="central">
                          {`${name} ${value}`}
                        </text>
                      );
                    }}
                    labelLine={{ strokeWidth: 1, stroke: '#CBD5E1' }}
                  >
                    {paymentStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => [`${value} دفعة`]} contentStyle={tooltipStyle} />
                  <Legend verticalAlign="bottom" height={30} formatter={(v: string) => <span className="text-sm text-slate-600 mx-1">{v}</span>} iconType="circle" iconSize={10} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Building Revenue Comparison (RTL horizontal bars) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
          <div className="flex items-center justify-end gap-2 px-6 pt-6 pb-2">
            <h2 className="font-bold text-slate-800">إيرادات المباني</h2>
            <Building2 className="h-4 w-4 text-blue-600" />
          </div>
          <div className="px-4 pb-6">
            <div className="h-[300px]" dir="ltr" ref={chart4Ref}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={buildingRevenueData.map(d => ({ ...d, revenue: -d.revenue }))}
                  layout="vertical" barCategoryGap="20%"
                  margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal stroke="#E2E8F0" vertical={false} />
                  <XAxis type="number" tickFormatter={(v) => `${Math.abs(v / 1000).toFixed(0)}ك`} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis dataKey="name" type="category" orientation="right" width={110} tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(value: number) => [formatCurrency(Math.abs(value), currency), 'الإيرادات']} contentStyle={tooltipStyle} />
                  <Bar dataKey="revenue" fill={CHART_COLORS.sky} radius={[0, 8, 8, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Buildings Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            نظرة عامة على المباني
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {buildings.map((building: any) => {
              const buildingUnits = units.filter((u: any) => u.building_id === building.id);
              const rented = buildingUnits.filter((u: any) => u.status === "rented").length;
              const vacant = buildingUnits.filter((u: any) => u.status === "vacant").length;
              const total = buildingUnits.length;
              const rate = total > 0 ? ((rented / total) * 100).toFixed(0) : 0;

              return (
                <Card key={building.id} className="bg-muted/50">
                  <CardContent className="pt-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold">{building.name}</h3>
                      <span className="text-sm text-muted-foreground">{rate}% إشغال</span>
                    </div>
                    <div className="flex gap-4 text-sm">
                      <div className="flex items-center gap-1">
                        <Home className="h-4 w-4 text-green-500" />
                        <span>{rented} مؤجرة</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Home className="h-4 w-4 text-orange-500" />
                        <span>{vacant} شاغرة</span>
                      </div>
                    </div>
                    <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${rate}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Tenant Detailed Report */}
      <TenantDetailedReport />
    </div>
  );
}
