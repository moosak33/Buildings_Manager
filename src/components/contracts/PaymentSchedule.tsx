import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSystemSettings } from '@/hooks/useSystemSettings';
import { formatCurrency, formatDate } from '@/lib/formatters';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Calendar,
  Loader2,
  Check,
} from 'lucide-react';
import DocumentActions from '@/components/shared/DocumentActions';
import type { Contract, Unit, Tenant, Building, Payment, PaymentStatus } from '@/types';

interface PaymentScheduleProps {
  contract: Contract & { unit: Unit & { building: Building }; tenant: Tenant };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ScheduleItem {
  month: Date;
  monthLabel: string;
  dueDate: Date;
  status: 'paid' | 'pending' | 'overdue' | 'upcoming';
  payment?: Payment;
  amount: number;
}

export default function PaymentSchedule({ contract, open, onOpenChange }: PaymentScheduleProps) {
  const { canEdit } = useAuth();
  const { currency, date_format } = useSystemSettings();
  const { toast } = useToast();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [markingAsPaid, setMarkingAsPaid] = useState<string | null>(null);

  // Helper: apply user-selected date format (accepts string or Date)
  const fmtDate = (date: string | Date): string => {
    const str = date instanceof Date ? date.toISOString().split('T')[0] : date;
    return formatDate(str, date_format);
  };

  useEffect(() => {
    if (open) {
      fetchPayments();
    }
  }, [open, contract.id]);

  const fetchPayments = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq('contract_id', contract.id)
        .order('for_month', { ascending: true });

      if (error) throw error;
      setPayments(data || []);
    } catch (error) {
      console.error('Error fetching payments:', error);
      toast({
        title: 'خطأ',
        description: 'حدث خطأ أثناء جلب الدفعات',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const schedule = useMemo(() => {
    const items: ScheduleItem[] = [];
    const startDate = new Date(contract.start_date);
    const endDate = new Date(contract.end_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Generate monthly schedule from start to end
    const currentMonth = new Date(startDate.getFullYear(), startDate.getMonth(), 1);

    while (currentMonth <= endDate) {
      const monthStr = currentMonth.toISOString().slice(0, 7); // YYYY-MM
      const dueDate = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), contract.payment_day || 1);
      
      // Find existing payment for this month
      const existingPayment = payments.find(p => p.for_month.startsWith(monthStr));

      let status: ScheduleItem['status'] = 'upcoming';
      
      if (existingPayment) {
        status = existingPayment.status as 'paid' | 'pending' | 'overdue';
      } else if (dueDate < today) {
        status = 'overdue';
      } else if (dueDate.getMonth() === today.getMonth() && dueDate.getFullYear() === today.getFullYear()) {
        status = 'pending';
      }

      items.push({
        month: new Date(currentMonth),
        monthLabel: currentMonth.toLocaleDateString('ar-SA', { year: 'numeric', month: 'long', numberingSystem: 'latn' }),
        dueDate,
        status,
        payment: existingPayment,
        amount: contract.monthly_rent,
      });

      currentMonth.setMonth(currentMonth.getMonth() + 1);
    }

    return items;
  }, [contract, payments]);

  const handleMarkAsPaid = async (item: ScheduleItem) => {
    const monthKey = item.month.toISOString().slice(0, 10);
    setMarkingAsPaid(monthKey);

    try {
      if (item.payment) {
        // Update existing payment
        const { error } = await supabase
          .from('payments')
          .update({
            status: 'paid',
            payment_date: new Date().toISOString().split('T')[0],
          })
          .eq('id', item.payment.id);

        if (error) throw error;
      } else {
        // Create new payment
        const { error } = await supabase.from('payments').insert({
          contract_id: contract.id,
          amount: contract.monthly_rent,
          for_month: item.month.toISOString().slice(0, 7) + '-01',
          due_date: item.dueDate.toISOString().split('T')[0],
          payment_date: new Date().toISOString().split('T')[0],
          status: 'paid',
        });

        if (error) throw error;
      }

      toast({
        title: 'تم التحديث',
        description: `تم تسجيل دفعة شهر ${item.monthLabel} كمدفوعة`,
      });

      fetchPayments();
    } catch (error: any) {
      console.error('Error marking as paid:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ',
        variant: 'destructive',
      });
    } finally {
      setMarkingAsPaid(null);
    }
  };

  const getStatusIcon = (status: ScheduleItem['status']) => {
    switch (status) {
      case 'paid':
        return <CheckCircle2 className="h-4 w-4 text-success" />;
      case 'pending':
        return <Clock className="h-4 w-4 text-warning" />;
      case 'overdue':
        return <AlertCircle className="h-4 w-4 text-destructive" />;
      case 'upcoming':
        return <Calendar className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getStatusBadge = (status: ScheduleItem['status']) => {
    const config = {
      paid: { label: 'مدفوع', className: 'bg-success/10 text-success border-0' },
      pending: { label: 'مستحق', className: 'bg-warning/10 text-warning border-0' },
      overdue: { label: 'متأخر', className: 'bg-destructive/10 text-destructive border-0' },
      upcoming: { label: 'قادم', className: 'bg-muted text-muted-foreground border-0' },
    };
    return config[status];
  };

  const stats = useMemo(() => {
    const paid = schedule.filter(s => s.status === 'paid').length;
    const pending = schedule.filter(s => s.status === 'pending').length;
    const overdue = schedule.filter(s => s.status === 'overdue').length;
    const upcoming = schedule.filter(s => s.status === 'upcoming').length;
    const totalPaid = schedule.filter(s => s.status === 'paid').reduce((sum, s) => sum + s.amount, 0);
    const totalRemaining = schedule.filter(s => s.status !== 'paid').reduce((sum, s) => sum + s.amount, 0);

    return { paid, pending, overdue, upcoming, totalPaid, totalRemaining, total: schedule.length };
  }, [schedule]);

  const scheduleDocumentData = useMemo(() => {
    const statusLabels = {
      paid: 'مدفوع',
      pending: 'مستحق',
      overdue: 'متأخر',
      upcoming: 'قادم',
    };

    return {
      title: 'جدولة دفعات العقد',
      subtitle: `${contract.tenant?.full_name} - ${contract.unit?.building?.name} / ${contract.unit?.unit_number}`,
      date: fmtDate(new Date().toISOString().split('T')[0]),
      sections: [
        { label: 'المستأجر', value: contract.tenant?.full_name || '' },
        { label: 'المبنى', value: contract.unit?.building?.name || '' },
        { label: 'الوحدة', value: contract.unit?.unit_number || '' },
        { label: 'فترة العقد', value: `${fmtDate(contract.start_date)} - ${fmtDate(contract.end_date)}` },
        { label: 'الإيجار الشهري', value: formatCurrency(contract.monthly_rent, currency) },
        { label: 'إجمالي المدفوع', value: formatCurrency(stats.totalPaid, currency) },
        { label: 'إجمالي المتبقي', value: formatCurrency(stats.totalRemaining, currency) },
      ],
      tableData: {
        headers: ['الشهر', 'تاريخ الاستحقاق', 'المبلغ', 'الحالة', 'تاريخ الدفع'],
        rows: schedule.map(item => [
          item.monthLabel,
          item.dueDate.toLocaleDateString('en-GB'),
          `${item.amount.toLocaleString('en-US')} ${currency}`,
          statusLabels[item.status],
          item.payment?.payment_date ? new Date(item.payment.payment_date).toLocaleDateString('en-GB') : '-',
        ]),
      },
      footer: `إجمالي الدفعات: ${stats.total} | مدفوع: ${stats.paid} | مستحق: ${stats.pending} | متأخر: ${stats.overdue}`,
    };
  }, [contract, schedule, stats]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              جدولة الدفعات - {contract.tenant?.full_name}
            </DialogTitle>
            <DocumentActions
              documentData={scheduleDocumentData}
              recipientEmail={contract.tenant?.email || undefined}
              recipientPhone={contract.tenant?.phone}
            />
          </div>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          {/* Contract Info */}
          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">الوحدة:</span>
                <p className="font-medium">{contract.unit?.building?.name} - {contract.unit?.unit_number}</p>
              </div>
              <div>
                <span className="text-muted-foreground">بداية العقد:</span>
                <p className="font-medium">{fmtDate(contract.start_date)}</p>
              </div>
              <div>
                <span className="text-muted-foreground">نهاية العقد:</span>
                <p className="font-medium">{fmtDate(contract.end_date)}</p>
              </div>
              <div>
                <span className="text-muted-foreground">الإيجار الشهري:</span>
                <p className="font-medium">{formatCurrency(contract.monthly_rent, currency)}</p>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-success/10 rounded-lg p-3 text-center">
              <div className="text-2xl font-bold text-success">{stats.paid}</div>
              <div className="text-xs text-muted-foreground">مدفوع</div>
            </div>
            <div className="bg-warning/10 rounded-lg p-3 text-center">
              <div className="text-2xl font-bold text-warning">{stats.pending}</div>
              <div className="text-xs text-muted-foreground">مستحق</div>
            </div>
            <div className="bg-destructive/10 rounded-lg p-3 text-center">
              <div className="text-2xl font-bold text-destructive">{stats.overdue}</div>
              <div className="text-xs text-muted-foreground">متأخر</div>
            </div>
            <div className="bg-muted rounded-lg p-3 text-center">
              <div className="text-2xl font-bold text-muted-foreground">{stats.upcoming}</div>
              <div className="text-xs text-muted-foreground">قادم</div>
            </div>
          </div>

          {/* Totals */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="bg-success/5 border border-success/20 rounded-lg p-3">
              <span className="text-muted-foreground">إجمالي المدفوع:</span>
              <p className="text-lg font-bold text-success">{formatCurrency(stats.totalPaid, currency)}</p>
            </div>
            <div className="bg-warning/5 border border-warning/20 rounded-lg p-3">
              <span className="text-muted-foreground">إجمالي المتبقي:</span>
              <p className="text-lg font-bold text-warning">{formatCurrency(stats.totalRemaining, currency)}</p>
            </div>
          </div>

          {/* Schedule Table */}
          <div className="flex-1 overflow-auto border rounded-lg">
            {isLoading ? (
              <div className="flex items-center justify-center p-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">الشهر</TableHead>
                    <TableHead className="text-right">تاريخ الاستحقاق</TableHead>
                    <TableHead className="text-right">المبلغ</TableHead>
                    <TableHead className="text-right">الحالة</TableHead>
                    <TableHead className="text-right">تاريخ الدفع</TableHead>
                    {canEdit && <TableHead className="text-right">إجراء</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schedule.map((item, index) => {
                    const statusBadge = getStatusBadge(item.status);
                    const monthKey = item.month.toISOString().slice(0, 10);
                    
                    return (
                      <TableRow key={index} className={item.status === 'overdue' ? 'bg-destructive/5' : ''}>
                        <TableCell className="font-medium">{item.monthLabel}</TableCell>
                        <TableCell>{fmtDate(item.dueDate)}</TableCell>
                        <TableCell>{formatCurrency(item.amount, currency)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getStatusIcon(item.status)}
                            <Badge className={statusBadge.className}>{statusBadge.label}</Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          {item.payment?.payment_date
                            ? fmtDate(item.payment.payment_date)
                            : '-'}
                        </TableCell>
                        {canEdit && (
                          <TableCell>
                            {item.status !== 'paid' && item.status !== 'upcoming' && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-success hover:text-success hover:bg-success/10"
                                onClick={() => handleMarkAsPaid(item)}
                                disabled={markingAsPaid === monthKey}
                              >
                                {markingAsPaid === monthKey ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <>
                                    <Check className="h-4 w-4 ml-1" />
                                    تسجيل كمدفوع
                                  </>
                                )}
                              </Button>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
