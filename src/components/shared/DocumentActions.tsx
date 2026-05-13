import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import {
  Printer,
  FileDown,
  Mail,
  MessageCircle,
  Share2,
  Loader2,
} from 'lucide-react';
import { useCompanySettings } from '@/hooks/useCompanySettings';

export interface DocumentData {
  title: string;
  subtitle?: string;
  date?: string;
  sections: {
    label: string;
    value: string;
  }[];
  tableData?: {
    headers: string[];
    rows: string[][];
  };
  footer?: string;
}

interface CompanyInfo {
  name?: string;
  nameEn?: string;
  logo?: string;
  address?: string;
  phone?: string;
  email?: string;
  commercialReg?: string;
  taxNumber?: string;
}

interface DocumentActionsProps {
  documentData: DocumentData;
  recipientEmail?: string;
  recipientPhone?: string;
  onPrint?: () => void;
  className?: string;
}

// Generate printable HTML content with company branding
const generatePrintableHTML = (documentData: DocumentData, companyInfo?: CompanyInfo): string => {
  const tableHTML = documentData.tableData
    ? `
      <table style="width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 13px;">
        <thead>
          <tr>
            ${documentData.tableData.headers.map(h => `<th style="padding: 12px 10px; border-bottom: 2px solid #cbd5e1; background-color: #f1f5f9; color: #334155; text-align: center; font-weight: 700;">${h}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${documentData.tableData.rows.map((row, idx) => `
            <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
              ${row.map(cell => `<td style="padding: 12px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; color: #475569;">${cell}</td>`).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
    `
    : '';

  const companyHeader = companyInfo?.name ? `
    <div class="company-header">
      ${companyInfo.logo ? `<img src="${companyInfo.logo}" alt="شعار الشركة" class="company-logo" />` : ''}
      <div class="company-info">
        <h2 class="company-name">${companyInfo.name}</h2>
        ${companyInfo.nameEn ? `<p class="company-name-en">${companyInfo.nameEn}</p>` : ''}
        ${companyInfo.address ? `<p class="company-address">${companyInfo.address}</p>` : ''}
        <div class="company-contact">
          ${companyInfo.phone ? `<span>هاتف: ${companyInfo.phone}</span>` : ''}
          ${companyInfo.email ? `<span>بريد: ${companyInfo.email}</span>` : ''}
        </div>
        <div class="company-reg">
          ${companyInfo.commercialReg ? `<span>س.ت: ${companyInfo.commercialReg}</span>` : ''}
          ${companyInfo.taxNumber ? `<span>الرقم الضريبي: ${companyInfo.taxNumber}</span>` : ''}
        </div>
      </div>
    </div>
  ` : '';

  return `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${documentData.title}</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700&display=swap');
        
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        @page {
          size: A4;
          margin: 0;
        }
        
        html, body {
          width: 210mm;
          min-height: 297mm;
          font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
          direction: rtl;
          text-align: right;
          background: white;
          color: #1f2937;
          line-height: 1.6;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        
        .page-wrapper {
          width: 210mm;
          min-height: 297mm;
          padding: 15mm;
          margin: 0 auto;
          background: white;
        }
        
        .document-frame {
          border: 2px solid #1e40af;
          border-radius: 6px;
          padding: 20px;
          background: white;
          position: relative;
          min-height: calc(297mm - 30mm - 4px);
          display: flex;
          flex-direction: column;
        }
        
        .document-frame::before {
          content: '';
          position: absolute;
          top: 6px;
          left: 6px;
          right: 6px;
          bottom: 6px;
          border: 1px solid #93c5fd;
          border-radius: 3px;
          pointer-events: none;
        }
        
        .company-header {
          display: flex;
          align-items: center;
          gap: 20px;
          padding-bottom: 20px;
          margin-bottom: 20px;
          border-bottom: 2px solid #e2e8f0;
        }
        
        .company-logo {
          width: 80px;
          height: 80px;
          object-fit: contain;
        }
        
        .company-info {
          flex: 1;
        }
        
        .company-name {
          font-size: 22px;
          font-weight: 700;
          color: #0f172a;
          margin-bottom: 4px;
        }
        
        .company-name-en {
          font-size: 12px;
          color: #64748b;
          margin-bottom: 4px;
        }
        
        .company-address {
          font-size: 11px;
          color: #475569;
          margin-bottom: 4px;
        }
        
        .company-contact, .company-reg {
          font-size: 11px;
          color: #64748b;
          display: flex;
          gap: 16px;
        }
        
        .header {
          text-align: center;
          margin-bottom: 24px;
          padding: 20px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          color: #0f172a;
        }
        
        .title {
          font-size: 18px;
          font-weight: 700;
          margin-bottom: 4px;
        }
        
        .subtitle {
          font-size: 12px;
          opacity: 0.9;
          margin-bottom: 2px;
        }
        
        .date {
          font-size: 10px;
          opacity: 0.8;
        }
        
        .sections {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
          margin: 20px 0;
          padding: 20px;
          background: #f8fafc;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
        }
        
        .section-item {
          display: flex;
          flex-direction: column;
          padding: 10px 12px;
          background: white;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
        }
        
        .section-label {
          font-size: 9px;
          color: #6b7280;
          margin-bottom: 2px;
          font-weight: 500;
        }
        
        .section-value {
          font-size: 12px;
          font-weight: 600;
          color: #1f2937;
        }
        
        .content-area {
          flex: 1;
        }
        
        .footer {
          text-align: center;
          margin-top: 20px;
          padding-top: 15px;
          border-top: 2px solid #e5e7eb;
          font-size: 11px;
          color: #6b7280;
        }
        
        .document-number {
          position: absolute;
          top: 15px;
          left: 20px;
          font-size: 9px;
          color: #9ca3af;
        }
        
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 15px;
          font-size: 10px;
        }
        
        th {
          padding: 8px 6px;
          border: 1px solid #1e40af;
          background-color: #1e40af;
          color: white;
          font-weight: 600;
          text-align: center;
        }
        
        td {
          padding: 6px;
          border: 1px solid #e2e8f0;
          text-align: center;
        }
        
        tr:nth-child(even) {
          background-color: #f8fafc;
        }
        
        .print-footer {
          margin-top: auto;
          padding-top: 15px;
          border-top: 1px dashed #d1d5db;
          display: flex;
          justify-content: space-between;
          font-size: 9px;
          color: #9ca3af;
        }
        
        @media print {
          html, body {
            width: 210mm;
            height: 297mm;
          }
          
          .page-wrapper {
            width: 210mm;
            height: 297mm;
            padding: 10mm;
            page-break-after: always;
          }
          
          .document-frame {
            min-height: calc(297mm - 20mm - 4px);
          }
        }
        
        @media screen {
          body {
            background: #e5e7eb;
            padding: 20px;
          }
          
          .page-wrapper {
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
          }
        }
      </style>
    </head>
    <body>
      <div class="page-wrapper">
        <div class="document-frame">
          <span class="document-number">رقم المستند: ${Date.now().toString().slice(-8)}</span>
          
          ${companyHeader}
          
          <div class="header">
            <h1 class="title">${documentData.title}</h1>
            ${documentData.subtitle ? `<p class="subtitle">${documentData.subtitle}</p>` : ''}
            ${documentData.date ? `<p class="date">${documentData.date}</p>` : ''}
          </div>
          
          <div class="content-area">
            <div class="sections">
              ${documentData.sections.map(section => `
                <div class="section-item">
                  <span class="section-label">${section.label}</span>
                  <span class="section-value">${section.value}</span>
                </div>
              `).join('')}
            </div>
            
            ${tableHTML}
            
            ${documentData.footer ? `<div class="footer">${documentData.footer}</div>` : ''}
          </div>
          
          <div class="print-footer">
            <span>تاريخ الطباعة: ${new Date().toLocaleDateString('en-GB')}</span>
            <span>هذا المستند صادر إلكترونياً</span>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
};

export default function DocumentActions({
  documentData,
  recipientEmail,
  recipientPhone,
  className,
}: DocumentActionsProps) {
  const { toast } = useToast();
  const [isExporting, setIsExporting] = useState(false);
  const { data: companySettings } = useCompanySettings();

  const getCompanyInfo = (): CompanyInfo | undefined => {
    if (!companySettings) return undefined;
    return {
      name: companySettings.company_name || undefined,
      nameEn: companySettings.company_name_en || undefined,
      logo: companySettings.logo_url || undefined,
      address: companySettings.address || undefined,
      phone: companySettings.phone || undefined,
      email: companySettings.email || undefined,
      commercialReg: companySettings.commercial_registration || undefined,
      taxNumber: companySettings.tax_number || undefined,
    };
  };

  const handlePrint = () => {
    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '-9999px';
      iframe.style.top = '-9999px';
      iframe.style.width = '210mm';
      iframe.style.height = '297mm';
      document.body.appendChild(iframe);

      const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!iframeDoc) {
        throw new Error('Could not access iframe document');
      }

      const htmlContent = generatePrintableHTML(documentData, getCompanyInfo());
      iframeDoc.open();
      iframeDoc.write(htmlContent);
      iframeDoc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1000);
      }, 1500);

      toast({
        title: 'جاري الطباعة',
        description: 'سيتم فتح نافذة الطباعة',
      });
    } catch (error) {
      console.error('Error printing:', error);
      toast({
        title: 'خطأ',
        description: 'حدث خطأ أثناء الطباعة',
        variant: 'destructive',
      });
    }
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '-9999px';
      iframe.style.top = '-9999px';
      iframe.style.width = '210mm';
      iframe.style.height = '297mm';
      document.body.appendChild(iframe);

      const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!iframeDoc) {
        throw new Error('Could not access iframe document');
      }

      const htmlContent = generatePrintableHTML(documentData, getCompanyInfo());
      iframeDoc.open();
      iframeDoc.write(htmlContent);
      iframeDoc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1000);
      }, 1500);

      toast({
        title: 'تصدير PDF',
        description: 'اختر "حفظ كـ PDF" من نافذة الطباعة',
      });
    } catch (error) {
      console.error('Error exporting PDF:', error);
      toast({
        title: 'خطأ',
        description: 'حدث خطأ أثناء التصدير',
        variant: 'destructive',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareWhatsApp = () => {
    try {
      const companyInfo = getCompanyInfo();
      const messageLines = [
        companyInfo?.name ? `🏢 *${companyInfo.name}*` : '',
        '',
        `📄 *${documentData.title}*`,
        documentData.subtitle ? `${documentData.subtitle}` : '',
        documentData.date ? `📅 ${documentData.date}` : '',
        '',
        '━━━━━━━━━━━━━━',
        ...documentData.sections.map(s => `▪️ ${s.label}: ${s.value}`),
        '',
      ];
      
      if (documentData.footer) {
        messageLines.push('━━━━━━━━━━━━━━');
        messageLines.push(documentData.footer);
      }

      if (companyInfo?.phone) {
        messageLines.push('');
        messageLines.push(`📞 للتواصل: ${companyInfo.phone}`);
      }
      
      const message = messageLines.filter(Boolean).join('\n');
      const encodedMessage = encodeURIComponent(message);
      
      let whatsappUrl: string;
      if (recipientPhone) {
        let phone = recipientPhone.replace(/\D/g, '');
        if (!phone.startsWith('968') && phone.length === 8) {
          phone = '968' + phone;
        }
        whatsappUrl = `https://wa.me/${phone}?text=${encodedMessage}`;
      } else {
        whatsappUrl = `https://wa.me/?text=${encodedMessage}`;
      }
      
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
      
      toast({
        title: 'تم',
        description: 'تم فتح واتساب للمشاركة',
      });
    } catch (error) {
      console.error('Error sharing to WhatsApp:', error);
      toast({
        title: 'خطأ',
        description: 'حدث خطأ أثناء المشاركة',
        variant: 'destructive',
      });
    }
  };

  const handleShareEmail = () => {
    try {
      const companyInfo = getCompanyInfo();
      const subject = companyInfo?.name 
        ? `${documentData.title} - ${companyInfo.name}`
        : documentData.title;
      
      const bodyLines = [
        companyInfo?.name ? companyInfo.name : '',
        companyInfo?.address ? companyInfo.address : '',
        '',
        documentData.subtitle || '',
        documentData.date ? `التاريخ: ${documentData.date}` : '',
        '',
        '─────────────────────',
        ...documentData.sections.map(s => `${s.label}: ${s.value}`),
        '─────────────────────',
        '',
        documentData.footer || '',
        '',
        companyInfo?.phone ? `للتواصل: ${companyInfo.phone}` : '',
        companyInfo?.email ? `البريد: ${companyInfo.email}` : '',
      ];
      
      const body = bodyLines.filter(Boolean).join('\n');
      
      const mailtoLink = recipientEmail 
        ? `mailto:${recipientEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
        : `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      
      window.location.href = mailtoLink;
      
      toast({
        title: 'تم',
        description: 'تم فتح تطبيق البريد الإلكتروني',
      });
    } catch (error) {
      console.error('Error opening email:', error);
      toast({
        title: 'خطأ',
        description: 'حدث خطأ أثناء فتح البريد',
        variant: 'destructive',
      });
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className={className}>
          {isExporting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <Share2 className="h-4 w-4 ml-2" />
              مشاركة
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 bg-popover">
        <DropdownMenuItem onClick={handlePrint} className="cursor-pointer">
          <Printer className="h-4 w-4 ml-2" />
          طباعة
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleExportPDF} className="cursor-pointer">
          <FileDown className="h-4 w-4 ml-2" />
          تصدير PDF
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleShareEmail} className="cursor-pointer">
          <Mail className="h-4 w-4 ml-2" />
          إرسال بالإيميل
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleShareWhatsApp} className="cursor-pointer">
          <MessageCircle className="h-4 w-4 ml-2" />
          إرسال بالواتساب
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
