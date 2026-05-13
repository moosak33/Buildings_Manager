import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSystemSettings } from "@/hooks/useSystemSettings";
import { formatCurrency } from "@/lib/formatters";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Users, Eye, Download, Loader2, FileText, CreditCard, Building2, FileDown, FileSpreadsheet } from "lucide-react";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { useCompanySettings } from "@/hooks/useCompanySettings";
import { PAYMENT_STATUS_LABELS } from "@/types";
import * as XLSX from "xlsx";

interface TenantReport {
  tenant: any;
  contracts: any[];
  payments: any[];
  totalPaid: number;
  totalPending: number;
  totalOverdue: number;
  activeContract: any | null;
  unit: any | null;
  building: any | null;
}

export default function TenantDetailedReport() {
  const { toast } = useToast();
  const { data: companySettings } = useCompanySettings();
  const { currency } = useSystemSettings();
  const [selectedTenant, setSelectedTenant] = useState<TenantReport | null>(null);
  const [isExportingPDF, setIsExportingPDF] = useState(false);

  const { data: tenants = [] } = useQuery({
    queryKey: ["tenants"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tenants").select("*");
      if (error) throw error;
      return data;
    },
  });

  const { data: contracts = [] } = useQuery({
    queryKey: ["contracts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("contracts").select("*");
      if (error) throw error;
      return data;
    },
  });

  const { data: payments = [] } = useQuery({
    queryKey: ["payments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payments").select("*");
      if (error) throw error;
      return data;
    },
  });

  const { data: units = [] } = useQuery({
    queryKey: ["units"],
    queryFn: async () => {
      const { data, error } = await supabase.from("units").select("*");
      if (error) throw error;
      return data;
    },
  });

  const { data: buildings = [] } = useQuery({
    queryKey: ["buildings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("buildings").select("*");
      if (error) throw error;
      return data;
    },
  });

  // Generate tenant reports
  const tenantReports: TenantReport[] = tenants.map((tenant: any) => {
    const tenantContracts = contracts.filter((c: any) => c.tenant_id === tenant.id);
    const contractIds = tenantContracts.map((c: any) => c.id);
    const tenantPayments = payments.filter((p: any) => contractIds.includes(p.contract_id));
    
    const activeContract = tenantContracts.find((c: any) => c.is_active);
    const unit = activeContract ? units.find((u: any) => u.id === activeContract.unit_id) : null;
    const building = unit ? buildings.find((b: any) => b.id === unit.building_id) : null;

    return {
      tenant,
      contracts: tenantContracts,
      payments: tenantPayments,
      totalPaid: tenantPayments.filter((p: any) => p.status === "paid").reduce((sum: number, p: any) => sum + parseFloat(p.amount), 0),
      totalPending: tenantPayments.filter((p: any) => p.status === "pending").reduce((sum: number, p: any) => sum + parseFloat(p.amount), 0),
      totalOverdue: tenantPayments.filter((p: any) => p.status === "overdue").reduce((sum: number, p: any) => sum + parseFloat(p.amount), 0),
      activeContract,
      unit,
      building,
    };
  });

  const exportTenantToPDF = (report: TenantReport) => {
    setIsExportingPDF(true);

    const htmlContent = `
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="UTF-8">
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap" rel="stylesheet">
        <title>تقرير المستأجر - ${report.tenant.full_name}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: 'Cairo', sans-serif;
            direction: rtl;
            padding: 40px;
            background: white;
            color: #1a1a1a;
            line-height: 1.8;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding-bottom: 24px;
            border-bottom: 3px solid #10b981;
            margin-bottom: 32px;
          }
          .logo-section {
            display: flex;
            align-items: center;
            gap: 16px;
          }
          .logo {
            width: 80px;
            height: 80px;
            object-fit: contain;
          }
          .company-info h1 {
            font-size: 24px;
            font-weight: 700;
            color: #10b981;
          }
          .company-info p {
            font-size: 12px;
            color: #666;
          }
          .report-title {
            text-align: center;
            font-size: 28px;
            font-weight: 700;
            color: #1a1a1a;
            margin-bottom: 8px;
          }
          .report-date {
            text-align: center;
            color: #666;
            margin-bottom: 32px;
          }
          .tenant-info {
            background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
            border-radius: 12px;
            padding: 24px;
            margin-bottom: 32px;
            border: 1px solid #10b981;
          }
          .tenant-name {
            font-size: 22px;
            font-weight: 700;
            color: #10b981;
            margin-bottom: 12px;
          }
          .tenant-details {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 16px;
          }
          .detail-item {
            display: flex;
            flex-direction: column;
          }
          .detail-label {
            font-size: 12px;
            color: #666;
          }
          .detail-value {
            font-size: 14px;
            font-weight: 600;
          }
          .summary-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 16px;
            margin-bottom: 32px;
          }
          .summary-card {
            border-radius: 12px;
            padding: 20px;
            text-align: center;
            color: white;
          }
          .summary-card.green { background: linear-gradient(135deg, #10b981 0%, #059669 100%); }
          .summary-card.orange { background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); }
          .summary-card.red { background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); }
          .summary-value {
            font-size: 24px;
            font-weight: 700;
            margin-bottom: 4px;
          }
          .summary-label {
            font-size: 13px;
            opacity: 0.9;
          }
          .section {
            margin-bottom: 32px;
          }
          .section-title {
            font-size: 18px;
            font-weight: 700;
            color: #1a1a1a;
            padding-bottom: 12px;
            border-bottom: 2px solid #e5e7eb;
            margin-bottom: 16px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          th {
            background: #10b981;
            color: white;
            padding: 12px 16px;
            text-align: right;
            font-weight: 600;
          }
          th:first-child { border-radius: 0 8px 0 0; }
          th:last-child { border-radius: 8px 0 0 0; }
          td {
            padding: 12px 16px;
            border-bottom: 1px solid #e5e7eb;
          }
          tr:nth-child(even) { background: #f9fafb; }
          .status-badge {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 16px;
            font-size: 12px;
            font-weight: 600;
          }
          .status-paid { background: #dcfce7; color: #166534; }
          .status-pending { background: #fef3c7; color: #92400e; }
          .status-overdue { background: #fee2e2; color: #991b1b; }
          .status-active { background: #dbeafe; color: #1e40af; }
          .status-inactive { background: #f3f4f6; color: #6b7280; }
          .contract-card {
            border: 1px solid #e5e7eb;
            border-radius: 12px;
            padding: 16px;
            margin-bottom: 12px;
            background: #fafafa;
          }
          .contract-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 12px;
          }
          .contract-title { font-weight: 700; font-size: 16px; }
          .contract-details {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 12px;
            font-size: 13px;
          }
          .footer {
            margin-top: 48px;
            padding-top: 24px;
            border-top: 2px solid #e5e7eb;
            text-align: center;
            color: #666;
            font-size: 12px;
          }
          .header-area {
            display: flex;
            align-items: center;
            gap: 20px;
            padding-bottom: 24px;
            border-bottom: 2px solid #e2e8f0;
            margin-bottom: 28px;
          }
          .company-logo {
            width: 90px;
            height: 90px;
            object-fit: contain;
            border-radius: 8px;
          }
          .company-details h1 {
            font-size: 22px;
            font-weight: 700;
            color: #0f172a;
            margin-bottom: 4px;
          }
          .company-details p { font-size: 12px; color: #64748b; margin-bottom: 2px; }
          .report-banner {
            background: linear-gradient(135deg, #0f766e 0%, #14b8a6 100%);
            border-radius: 12px; padding: 20px 28px;
            text-align: center; color: white; margin-bottom: 28px;
          }
          .report-banner h2 { font-size: 22px; font-weight: 700; margin-bottom: 4px; }
          .report-banner p { font-size: 13px; opacity: 0.85; }
          @media print {
            body { padding: 20px; }
          }
        </style>
      </head>
      <body>
        <div class="header-area">
          ${companySettings?.logo_url
            ? `<img src="${companySettings.logo_url}" class="company-logo" alt="Logo" />`
            : `<div style="width:90px;height:90px;border-radius:8px;background:#ccfbf1;display:flex;align-items:center;justify-content:center;font-size:28px">🏢</div>`
          }
          <div class="company-details">
            <h1>${companySettings?.company_name || 'نظام إدارة المباني'}</h1>
            ${companySettings?.address ? `<p>📍 ${companySettings.address}</p>` : ''}
            ${companySettings?.phone ? `<p>📞 ${companySettings.phone}</p>` : ''}
            ${companySettings?.email ? `<p>✉️ ${companySettings.email}</p>` : ''}
            ${companySettings?.commercial_registration ? `<p>س.ت: ${companySettings.commercial_registration}</p>` : ''}
          </div>
        </div>

        <div class="report-banner">
          <h2>تقرير مفصل للمستأجر</h2>
          <p>تاريخ التقرير: ${format(new Date(), "d MMMM yyyy", { locale: ar })}</p>
        </div>

        <div class="tenant-info">
          <div class="tenant-name">${report.tenant.full_name}</div>
          <div class="tenant-details">
            <div class="detail-item">
              <span class="detail-label">رقم الهوية</span>
              <span class="detail-value">${report.tenant.id_number || '-'}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">رقم الهاتف</span>
              <span class="detail-value">${report.tenant.phone || '-'}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">الموقع الحالي</span>
              <span class="detail-value">${report.building?.name || '-'} - ${report.unit?.unit_number || '-'}</span>
            </div>
          </div>
        </div>

        <div class="summary-grid">
          <div class="summary-card green">
            <div class="summary-value">${formatCurrency(report.totalPaid, currency)}</div>
            <div class="summary-label">إجمالي المدفوع</div>
          </div>
          <div class="summary-card orange">
            <div class="summary-value">${formatCurrency(report.totalPending, currency)}</div>
            <div class="summary-label">معلق</div>
          </div>
          <div class="summary-card red">
            <div class="summary-value">${formatCurrency(report.totalOverdue, currency)}</div>
            <div class="summary-label">متأخر</div>
          </div>
        </div>

        <div class="section">
          <h3 class="section-title">العقود (${report.contracts.length})</h3>
          ${report.contracts.map((contract: any) => {
            const contractUnit = units.find((u: any) => u.id === contract.unit_id);
            const contractBuilding = contractUnit ? buildings.find((b: any) => b.id === contractUnit.building_id) : null;
            return `
              <div class="contract-card">
                <div class="contract-header">
                  <span class="contract-title">${contractBuilding?.name || ''} - وحدة ${contractUnit?.unit_number || ''}</span>
                  <span class="status-badge ${contract.is_active ? 'status-active' : 'status-inactive'}">
                    ${contract.is_active ? 'نشط' : 'منتهي'}
                  </span>
                </div>
                <div class="contract-details">
                  <div class="detail-item">
                    <span class="detail-label">تاريخ البداية</span>
                    <span class="detail-value">${format(new Date(contract.start_date), "d MMM yyyy", { locale: ar })}</span>
                  </div>
                  <div class="detail-item">
                    <span class="detail-label">تاريخ النهاية</span>
                    <span class="detail-value">${format(new Date(contract.end_date), "d MMM yyyy", { locale: ar })}</span>
                  </div>
                  <div class="detail-item">
                    <span class="detail-label">الإيجار الشهري</span>
                    <span class="detail-value">${formatCurrency(parseFloat(contract.monthly_rent), currency)}</span>
                  </div>
                  <div class="detail-item">
                    <span class="detail-label">المدة</span>
                    <span class="detail-value">${contract.duration_months} شهر</span>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="section">
          <h3 class="section-title">سجل المدفوعات (${report.payments.length})</h3>
          <table>
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>المبلغ</th>
                <th>الحالة</th>
                <th>ملاحظات</th>
              </tr>
            </thead>
            <tbody>
              ${report.payments.length > 0 ? report.payments.map((payment: any) => `
                <tr>
                  <td>${payment.payment_date ? format(new Date(payment.payment_date), "d MMM yyyy", { locale: ar }) : '-'}</td>
                  <td>${formatCurrency(parseFloat(payment.amount), currency)}</td>
                  <td>
                    <span class="status-badge status-${payment.status}">
                      ${payment.status === 'paid' ? 'مدفوع' : payment.status === 'pending' ? 'معلق' : 'متأخر'}
                    </span>
                  </td>
                  <td>${payment.notes || '-'}</td>
                </tr>
              `).join('') : '<tr><td colspan="4" style="text-align: center;">لا توجد مدفوعات</td></tr>'}
            </tbody>
          </table>
        </div>

        <div class="footer">
          <p>تم إنشاء هذا التقرير تلقائياً بواسطة ${companySettings?.company_name || 'نظام إدارة المباني'}</p>
          <p>${format(new Date(), "d MMMM yyyy - HH:mm", { locale: ar })}</p>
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
        }, 1500);
      };
    } else {
      setIsExportingPDF(false);
    }

    toast({ title: "جاري تحضير تقرير المستأجر..." });
  };

  const exportTenantToExcel = (report: TenantReport) => {
    const workbook = XLSX.utils.book_new();

    // 1. Tenant Info Sheet
    const tenantInfo = [
      { "البيان": "الاسم", "القيمة": report.tenant.full_name },
      { "البيان": "رقم الهوية", "القيمة": report.tenant.id_number || '-' },
      { "البيان": "رقم الهاتف", "القيمة": report.tenant.phone || '-' },
      { "البيان": "الموقع الحالي", "القيمة": `${report.building?.name || '-'} - ${report.unit?.unit_number || '-'}` },
      { "البيان": "إجمالي المدفوع", "القيمة": formatCurrency(report.totalPaid, currency) },
      { "البيان": "المعلق", "القيمة": formatCurrency(report.totalPending, currency) },
      { "البيان": "المتأخر", "القيمة": formatCurrency(report.totalOverdue, currency) },
    ];
    const infoSheet = XLSX.utils.json_to_sheet(tenantInfo);
    XLSX.utils.book_append_sheet(workbook, infoSheet, "بيانات المستأجر");

    // 2. Contracts Sheet
    const contractsData = report.contracts.map((c: any) => {
      const contractUnit = units.find((u: any) => u.id === c.unit_id);
      const contractBuilding = contractUnit ? buildings.find((b: any) => b.id === contractUnit.building_id) : null;
      return {
        "رقم العقد": c.id.substring(0, 8),
        "المبنى": contractBuilding?.name || '-',
        "الوحدة": contractUnit?.unit_number || '-',
        "تاريخ البداية": c.start_date ? format(new Date(c.start_date), "yyyy-MM-dd") : '',
        "تاريخ النهاية": c.end_date ? format(new Date(c.end_date), "yyyy-MM-dd") : '',
        "الإيجار الشهري": c.monthly_rent,
        "المدة": c.duration_months,
        "الحالة": c.is_active ? 'نشط' : 'منتهي'
      };
    });
    const contractsSheet = XLSX.utils.json_to_sheet(contractsData);
    XLSX.utils.book_append_sheet(workbook, contractsSheet, "سجل العقود");

    // 3. Payments Sheet
    const paymentsData = report.payments.map((p: any) => ({
      "رقم الإيصال": p.receipt_number || p.id.substring(0, 8),
      "التاريخ": p.payment_date ? format(new Date(p.payment_date), "yyyy-MM-dd") : '',
      "المبلغ": p.amount,
      "الحالة": PAYMENT_STATUS_LABELS[p.status as keyof typeof PAYMENT_STATUS_LABELS] || p.status,
      "ملاحظات": p.notes || '-'
    }));
    const paymentsSheet = XLSX.utils.json_to_sheet(paymentsData);
    XLSX.utils.book_append_sheet(workbook, paymentsSheet, "سجل المدفوعات");

    XLSX.writeFile(workbook, `تقرير_المستأجر_${report.tenant.full_name.replace(/ /g, '_')}_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
    toast({ title: "تم تصدير تقرير المستأجر بنجاح" });
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      paid: "default",
      pending: "secondary",
      overdue: "destructive",
    };
    return (
      <Badge variant={variants[status] || "outline"}>
        {PAYMENT_STATUS_LABELS[status as keyof typeof PAYMENT_STATUS_LABELS] || status}
      </Badge>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          تقرير المستأجرين المفصل
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>المستأجر</TableHead>
                <TableHead>رقم الهوية</TableHead>
                <TableHead>الموقع الحالي</TableHead>
                <TableHead>العقود</TableHead>
                <TableHead>إجمالي المدفوع</TableHead>
                <TableHead>المستحق</TableHead>
                <TableHead>الإجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenantReports.map((report) => (
                <TableRow key={report.tenant.id}>
                  <TableCell className="font-medium">{report.tenant.full_name}</TableCell>
                  <TableCell>{report.tenant.id_number || '-'}</TableCell>
                  <TableCell>
                    {report.building && report.unit ? (
                      <span className="flex items-center gap-1">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                        {report.building.name} - {report.unit.unit_number}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={report.activeContract ? "default" : "secondary"}>
                      {report.contracts.length} عقد
                      {report.activeContract && " (نشط)"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-green-600 font-semibold">
                    {formatCurrency(report.totalPaid, currency)}
                  </TableCell>
                  <TableCell>
                    {report.totalOverdue > 0 ? (
                      <span className="text-destructive font-semibold">
                        {formatCurrency(report.totalOverdue, currency)}
                      </span>
                    ) : report.totalPending > 0 ? (
                      <span className="text-orange-500 font-semibold">
                        {formatCurrency(report.totalPending, currency)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedTenant(report)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-4xl max-h-[90vh]">
                          <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                              <Users className="h-5 w-5" />
                              تفاصيل المستأجر: {report.tenant.full_name}
                            </DialogTitle>
                          </DialogHeader>
                          <ScrollArea className="max-h-[70vh]">
                            <div className="space-y-6 p-4">
                              {/* Tenant Info */}
                              <div className="grid grid-cols-3 gap-4 p-4 bg-muted rounded-lg">
                                <div>
                                  <p className="text-sm text-muted-foreground">رقم الهوية</p>
                                  <p className="font-semibold">{report.tenant.id_number || '-'}</p>
                                </div>
                                <div>
                                  <p className="text-sm text-muted-foreground">رقم الهاتف</p>
                                  <p className="font-semibold">{report.tenant.phone || '-'}</p>
                                </div>
                                <div>
                                  <p className="text-sm text-muted-foreground">الموقع الحالي</p>
                                  <p className="font-semibold">
                                    {report.building?.name || '-'} - {report.unit?.unit_number || '-'}
                                  </p>
                                </div>
                              </div>

                              {/* Summary */}
                              <div className="grid grid-cols-3 gap-4">
                                <Card className="bg-green-50 border-green-200">
                                  <CardContent className="pt-4 text-center">
                                    <CreditCard className="h-8 w-8 text-green-600 mx-auto mb-2" />
                                    <p className="text-2xl font-bold text-green-600">
                                      {formatCurrency(report.totalPaid, currency)}
                                    </p>
                                    <p className="text-sm text-muted-foreground">إجمالي المدفوع</p>
                                  </CardContent>
                                </Card>
                                <Card className="bg-orange-50 border-orange-200">
                                  <CardContent className="pt-4 text-center">
                                    <CreditCard className="h-8 w-8 text-orange-600 mx-auto mb-2" />
                                    <p className="text-2xl font-bold text-orange-600">
                                      {formatCurrency(report.totalPending, currency)}
                                    </p>
                                    <p className="text-sm text-muted-foreground">معلق</p>
                                  </CardContent>
                                </Card>
                                <Card className="bg-red-50 border-red-200">
                                  <CardContent className="pt-4 text-center">
                                    <CreditCard className="h-8 w-8 text-red-600 mx-auto mb-2" />
                                    <p className="text-2xl font-bold text-red-600">
                                      {formatCurrency(report.totalOverdue, currency)}
                                    </p>
                                    <p className="text-sm text-muted-foreground">متأخر</p>
                                  </CardContent>
                                </Card>
                              </div>

                              {/* Contracts */}
                              <div>
                                <h4 className="font-semibold mb-3 flex items-center gap-2">
                                  <FileText className="h-4 w-4" />
                                  العقود ({report.contracts.length})
                                </h4>
                                <div className="space-y-3">
                                  {report.contracts.map((contract: any) => {
                                    const contractUnit = units.find((u: any) => u.id === contract.unit_id);
                                    const contractBuilding = contractUnit 
                                      ? buildings.find((b: any) => b.id === contractUnit.building_id) 
                                      : null;
                                    return (
                                      <Card key={contract.id} className="bg-muted/50">
                                        <CardContent className="pt-4">
                                          <div className="flex justify-between items-start mb-2">
                                            <span className="font-semibold">
                                              {contractBuilding?.name} - وحدة {contractUnit?.unit_number}
                                            </span>
                                            <Badge variant={contract.is_active ? "default" : "secondary"}>
                                              {contract.is_active ? 'نشط' : 'منتهي'}
                                            </Badge>
                                          </div>
                                          <div className="grid grid-cols-4 gap-4 text-sm">
                                            <div>
                                              <span className="text-muted-foreground">البداية: </span>
                                              {format(new Date(contract.start_date), "d MMM yyyy", { locale: ar })}
                                            </div>
                                            <div>
                                              <span className="text-muted-foreground">النهاية: </span>
                                              {format(new Date(contract.end_date), "d MMM yyyy", { locale: ar })}
                                            </div>
                                            <div>
                                              <span className="text-muted-foreground">الإيجار: </span>
                                              {formatCurrency(parseFloat(contract.monthly_rent), currency)}
                                            </div>
                                            <div>
                                              <span className="text-muted-foreground">المدة: </span>
                                              {contract.duration_months} شهر
                                            </div>
                                          </div>
                                        </CardContent>
                                      </Card>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Payments History */}
                              <div>
                                <h4 className="font-semibold mb-3 flex items-center gap-2">
                                  <CreditCard className="h-4 w-4" />
                                  سجل المدفوعات ({report.payments.length})
                                </h4>
                                <Table>
                                  <TableHeader>
                                    <TableRow>
                                      <TableHead>التاريخ</TableHead>
                                      <TableHead>المبلغ</TableHead>
                                      <TableHead>الحالة</TableHead>
                                      <TableHead>ملاحظات</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {report.payments.length > 0 ? (
                                      report.payments.map((payment: any) => (
                                        <TableRow key={payment.id}>
                                          <TableCell>
                                            {payment.payment_date 
                                              ? format(new Date(payment.payment_date), "d MMM yyyy", { locale: ar })
                                              : '-'}
                                          </TableCell>
                                          <TableCell>{formatCurrency(parseFloat(payment.amount), currency)}</TableCell>
                                          <TableCell>{getStatusBadge(payment.status)}</TableCell>
                                          <TableCell className="text-muted-foreground">
                                            {payment.notes || '-'}
                                          </TableCell>
                                        </TableRow>
                                      ))
                                    ) : (
                                      <TableRow>
                                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                                          لا توجد مدفوعات
                                        </TableCell>
                                      </TableRow>
                                    )}
                                  </TableBody>
                                </Table>
                              </div>
                            </div>
                          </ScrollArea>
                        </DialogContent>
                      </Dialog>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" disabled={isExportingPDF}>
                            {isExportingPDF ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Download className="h-4 w-4" />
                            )}
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40">
                          <DropdownMenuItem onClick={() => exportTenantToPDF(report)} className="cursor-pointer">
                            <FileDown className="h-4 w-4 ml-2 text-red-500" />
                            تصدير PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => exportTenantToExcel(report)} className="cursor-pointer">
                            <FileSpreadsheet className="h-4 w-4 ml-2 text-green-600" />
                            تصدير Excel
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
