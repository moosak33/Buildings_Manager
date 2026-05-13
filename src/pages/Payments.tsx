import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSystemSettings } from '@/hooks/useSystemSettings';
import { formatCurrency, formatDate, formatMonth } from '@/lib/formatters';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import {
  CreditCard,
  Plus,
  Search,
  Edit2,
  Trash2,
  Loader2,
  CheckCircle2,
  Clock,
  AlertCircle,
  Receipt,
  Calendar,
  Filter,
  Building2,
  FileText,
  Upload,
} from 'lucide-react';
import DocumentActions from '@/components/shared/DocumentActions';
import type { Payment, Contract, Unit, Tenant, Building, PaymentStatus } from '@/types';
import { PAYMENT_STATUS_LABELS } from '@/types';

type PaymentWithDetails = Payment & {
  contract: Contract & {
    unit: Unit & { building: Building };
    tenant: Tenant;
  };
};

const PAYMENT_METHODS = [
  { value: 'cash', label: 'نقداً' },
  { value: 'bank_transfer', label: 'تحويل بنكي' },
  { value: 'cheque', label: 'شيك' },
  { value: 'card', label: 'بطاقة' },
];

export default function Payments() {
  const { canEdit, isAdmin, user } = useAuth();
  const { toast } = useToast();
  const { currency, date_format } = useSystemSettings();
  const [searchParams] = useSearchParams();
  const [payments, setPayments] = useState<PaymentWithDetails[]>([]);
  const [contracts, setContracts] = useState<(Contract & { unit: Unit & { building: Building }; tenant: Tenant })[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || 'all');
  const [selectedBuilding, setSelectedBuilding] = useState<string>('all');
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    contract_id: '',
    amount: '',
    payment_date: new Date().toISOString().split('T')[0],
    status: 'pending' as PaymentStatus,
    payment_method: '',
    receipt_number: '',
    notes: '',
    for_month: '',
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [paymentsRes, contractsRes, buildingsRes] = await Promise.all([
        supabase
          .from('payments')
          .select(`
            *,
            contract:contracts(
              *,
              unit:units(*, building:buildings(*)),
              tenant:tenants(*)
            )
          `)
          .order('due_date', { ascending: false }),
        supabase
          .from('contracts')
          .select('*, unit:units(*, building:buildings(*)), tenant:tenants(*)')
          .eq('is_active', true)
          .order('created_at', { ascending: false }),
        supabase
          .from('buildings')
          .select('*')
          .order('name'),
      ]);

      if (paymentsRes.error) throw paymentsRes.error;
      if (contractsRes.error) throw contractsRes.error;
      if (buildingsRes.error) throw buildingsRes.error;

      setPayments(paymentsRes.data as any || []);
      setContracts(contractsRes.data as any || []);
      setBuildings(buildingsRes.data as any || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: 'خطأ',
        description: 'حدث خطأ أثناء جلب البيانات',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleContractSelect = (contractId: string) => {
    const contract = contracts.find(c => c.id === contractId);
    
    // Calculate sequential receipt number for all payments globally
    const globalPaymentsCount = payments.length;
    const nextReceiptNumber = String(globalPaymentsCount + 1).padStart(6, '0');

    setFormData(prev => ({
      ...prev,
      contract_id: contractId,
      amount: contract ? contract.monthly_rent.toString() : '',
      receipt_number: nextReceiptNumber,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.contract_id || !formData.amount || !formData.for_month) {
      toast({
        title: 'خطأ',
        description: 'يرجى ملء الحقول المطلوبة',
        variant: 'destructive',
      });
      return;
    }

    try {
      const paymentData = {
        contract_id: formData.contract_id,
        amount: parseFloat(formData.amount),
        payment_date: formData.payment_date,
        due_date: formData.payment_date, // fallback for db constraint
        status: formData.status,
        payment_method: formData.payment_method || null,
        receipt_number: formData.receipt_number || null,
        notes: formData.notes || null,
        for_month: formData.for_month,
        created_by: user?.id,
      };

      if (editingPayment) {
        const { error } = await supabase
          .from('payments')
          .update(paymentData)
          .eq('id', editingPayment.id);

        if (error) throw error;

        toast({
          title: 'تم التحديث',
          description: 'تم تحديث بيانات الدفعة بنجاح',
        });
      } else {
        const { error } = await supabase.from('payments').insert(paymentData);

        if (error) throw error;

        toast({
          title: 'تمت الإضافة',
          description: 'تم إضافة الدفعة بنجاح',
        });
      }

      resetForm();
      fetchData();
    } catch (error: any) {
      console.error('Error saving payment:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ أثناء حفظ البيانات',
        variant: 'destructive',
      });
    }
  };

  const resetForm = () => {
    setIsDialogOpen(false);
    setEditingPayment(null);
    setFormData({
      contract_id: '',
      amount: '',
      payment_date: new Date().toISOString().split('T')[0],
      status: 'pending',
      payment_method: '',
      receipt_number: '',
      notes: '',
      for_month: '',
    });
  };

  const handleEdit = (payment: Payment) => {
    setEditingPayment(payment);
    setFormData({
      contract_id: payment.contract_id,
      amount: payment.amount.toString(),
      payment_date: payment.payment_date || new Date().toISOString().split('T')[0],
      status: payment.status,
      payment_method: payment.payment_method || '',
      receipt_number: payment.receipt_number || '',
      notes: payment.notes || '',
      for_month: payment.for_month,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from('payments').delete().eq('id', id);

      if (error) throw error;

      toast({
        title: 'تم الحذف',
        description: 'تم حذف الدفعة بنجاح',
      });

      fetchData();
    } catch (error: any) {
      console.error('Error deleting payment:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ أثناء الحذف',
        variant: 'destructive',
      });
    }
  };

  const markAsPaid = async (payment: Payment) => {
    try {
      const { error } = await supabase
        .from('payments')
        .update({
          status: 'paid',
          payment_date: new Date().toISOString().split('T')[0],
        })
        .eq('id', payment.id);

      if (error) throw error;

      toast({
        title: 'تم التحديث',
        description: 'تم تسجيل الدفعة كمدفوعة',
      });

      fetchData();
    } catch (error: any) {
      console.error('Error updating payment:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ',
        variant: 'destructive',
      });
    }
  };


  const filteredPayments = payments.filter((payment) => {
    const matchesSearch =
      payment.contract?.tenant?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      payment.contract?.unit?.unit_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      payment.contract?.unit?.building?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      payment.receipt_number?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || payment.status === statusFilter;
    const matchesBuilding = selectedBuilding === 'all' || payment.contract?.unit?.building_id === selectedBuilding;
    return matchesSearch && matchesStatus && matchesBuilding;
  });

  const fmtDate = (date: string) => formatDate(date, date_format);
  const fmtMonth = (date: string) => formatMonth(date);

  const getStatusIcon = (status: PaymentStatus) => {
    switch (status) {
      case 'paid':
        return <CheckCircle2 className="h-4 w-4 text-success" />;
      case 'pending':
        return <Clock className="h-4 w-4 text-warning" />;
      case 'overdue':
        return <AlertCircle className="h-4 w-4 text-destructive" />;
    }
  };

  const getStatusBadgeClass = (status: PaymentStatus) => {
    switch (status) {
      case 'paid':
        return 'bg-success/10 text-success border-0';
      case 'pending':
        return 'bg-warning/10 text-warning border-0';
      case 'overdue':
        return 'bg-destructive/10 text-destructive border-0';
    }
  };

  // Stats
  const stats = {
    total: payments.length,
    paid: payments.filter(p => p.status === 'paid').length,
    pending: payments.filter(p => p.status === 'pending').length,
    overdue: payments.filter(p => p.status === 'overdue').length,
    totalPaid: payments.filter(p => p.status === 'paid').reduce((sum, p) => sum + Number(p.amount), 0),
    totalPending: payments.filter(p => p.status !== 'paid').reduce((sum, p) => sum + Number(p.amount), 0),
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">الدفعات</h1>
          <p className="text-muted-foreground">إدارة دفعات الإيجار</p>
        </div>

        {canEdit && (
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            if (!open) resetForm();
            else setIsDialogOpen(true);
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 ml-2" />
                إضافة دفعة
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[550px]">
              <DialogHeader>
                <DialogTitle>
                  {editingPayment ? 'تعديل الدفعة' : 'إضافة دفعة جديدة'}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="contract_id">العقد *</Label>
                  <Select
                    value={formData.contract_id}
                    onValueChange={handleContractSelect}
                    disabled={!!editingPayment}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="اختر العقد" />
                    </SelectTrigger>
                    <SelectContent>
                      {contracts.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.tenant?.full_name} - {c.unit?.building?.name} / {c.unit?.unit_number}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="amount">المبلغ *</Label>
                    <Input
                      id="amount"
                      type="number"
                      step="0.01"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                      placeholder="المبلغ"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="for_month">عن شهر *</Label>
                    <Input
                      id="for_month"
                      type="month"
                      value={formData.for_month ? formData.for_month.substring(0, 7) : ''}
                      onChange={(e) => setFormData({ ...formData, for_month: e.target.value + '-01' })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="payment_date">تاريخ الدفع *</Label>
                    <Input
                      id="payment_date"
                      type="date"
                      value={formData.payment_date}
                      onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="receipt_number">رقم الإيصال</Label>
                    <Input
                      id="receipt_number"
                      value={formData.receipt_number}
                      onChange={(e) => setFormData({ ...formData, receipt_number: e.target.value })}
                      placeholder="آلي وتسلسلي لكل عقد"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="status">الحالة</Label>
                    <Select
                      value={formData.status}
                      onValueChange={(value: PaymentStatus) => setFormData({ ...formData, status: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">قيد الانتظار</SelectItem>
                        <SelectItem value="paid">مدفوع</SelectItem>
                        <SelectItem value="overdue">متأخر</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="payment_method">طريقة الدفع</Label>
                    <Select
                      value={formData.payment_method}
                      onValueChange={(value) => setFormData({ ...formData, payment_method: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر الطريقة" />
                      </SelectTrigger>
                      <SelectContent>
                        {PAYMENT_METHODS.map((method) => (
                          <SelectItem key={method.value} value={method.value}>
                            {method.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>



                <div className="space-y-2">
                  <Label htmlFor="notes">ملاحظات</Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="ملاحظات إضافية"
                    rows={2}
                  />
                </div>

                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={resetForm}>
                    إلغاء
                  </Button>
                  <Button type="submit">
                    {editingPayment ? 'تحديث' : 'إضافة'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
            <CreditCard className="h-5 w-5 text-blue-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">إجمالي المحصّل</p>
            <p className="text-lg font-bold truncate text-slate-800">{formatCurrency(stats.totalPaid, currency)}</p>
            <p className="text-[10px] text-slate-400 mt-1">{stats.paid} دفعة مدفوعة</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
            <Clock className="h-5 w-5 text-amber-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">المستحق</p>
            <p className="text-lg font-bold truncate text-amber-700">{formatCurrency(stats.totalPending, currency)}</p>
            <p className="text-[10px] text-slate-400 mt-1">{stats.pending + stats.overdue} دفعة</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
            <Clock className="h-5 w-5 text-slate-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">قيد الانتظار</p>
            <p className="text-lg font-bold truncate text-slate-800">{stats.pending}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
            <AlertCircle className="h-5 w-5 text-red-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">متأخرة</p>
            <p className="text-lg font-bold truncate text-red-700">{stats.overdue}</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="بحث..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pr-10"
          />
        </div>

        <Select value={selectedBuilding} onValueChange={setSelectedBuilding}>
          <SelectTrigger className="w-[180px]">
            <Building2 className="h-4 w-4 ml-2" />
            <SelectValue placeholder="جميع المباني" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">جميع المباني</SelectItem>
            {buildings.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <Filter className="h-4 w-4 ml-2" />
            <SelectValue placeholder="الحالة" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">جميع الدفعات</SelectItem>
            <SelectItem value="paid">مدفوع</SelectItem>
            <SelectItem value="pending">قيد الانتظار</SelectItem>
            <SelectItem value="overdue">متأخر</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Payments List */}
      {filteredPayments.length === 0 ? (
        <Card className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] overflow-hidden">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CreditCard className="h-16 w-16 text-slate-300 mb-4" />
            <h3 className="text-lg font-semibold text-slate-700 mb-2">لا توجد دفعات</h3>
            <p className="text-slate-500 text-center mb-4">
              {searchQuery || statusFilter !== 'all'
                ? 'لا توجد نتائج مطابقة للبحث'
                : 'ابدأ بإضافة دفعات جديدة'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredPayments.map((payment) => (
            <Card key={payment.id} className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] hover:shadow-[0_16px_40px_rgba(15,23,42,0.10)] hover:-translate-y-1 transition-all overflow-hidden">
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-lg ${
                      payment.status === 'paid' ? 'bg-success/10' :
                      payment.status === 'pending' ? 'bg-warning/10' : 'bg-destructive/10'
                    }`}>
                      {getStatusIcon(payment.status)}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{payment.contract?.tenant?.full_name}</h3>
                        <Badge variant="secondary" className={getStatusBadgeClass(payment.status)}>
                          {PAYMENT_STATUS_LABELS[payment.status]}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {payment.contract?.unit?.building?.name} - وحدة {payment.contract?.unit?.unit_number}
                      </p>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          عن: {fmtMonth(payment.for_month)}
                        </span>
                        <span>الاستحقاق: {fmtDate(payment.due_date)}</span>
                        {payment.receipt_number && (
                          <span className="flex items-center gap-1">
                            <Receipt className="h-3 w-3" />
                            {payment.receipt_number}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-left">
                      <p className="text-xl font-bold">{formatCurrency(Number(payment.amount), currency)}</p>
                      {payment.payment_method && (
                        <p className="text-xs text-muted-foreground">
                          {PAYMENT_METHODS.find(m => m.value === payment.payment_method)?.label}
                        </p>
                      )}
                    </div>

                    <div className="flex gap-1">
                      <DocumentActions
                        documentData={{
                          title: 'إيصال استلام دفعة إيجار',
                          subtitle: `${payment.contract?.tenant?.full_name} - ${payment.contract?.unit?.building?.name}`,
                          date: fmtDate(payment.payment_date),
                          sections: [
                            { label: 'المستأجر', value: payment.contract?.tenant?.full_name || '' },
                            { label: 'المبنى', value: payment.contract?.unit?.building?.name || '' },
                            { label: 'الوحدة', value: payment.contract?.unit?.unit_number || '' },
                            { label: 'عن شهر', value: fmtMonth(payment.for_month) },
                            { label: 'المبلغ', value: formatCurrency(Number(payment.amount), currency) },
                            { label: 'تاريخ الاستحقاق', value: fmtDate(payment.due_date) },
                            { label: 'تاريخ الدفع', value: fmtDate(payment.payment_date) },
                            { label: 'طريقة الدفع', value: PAYMENT_METHODS.find(m => m.value === payment.payment_method)?.label || '-' },
                            { label: 'رقم الإيصال', value: payment.receipt_number || '-' },
                            { label: 'الحالة', value: PAYMENT_STATUS_LABELS[payment.status] },
                          ],
                          footer: payment.notes || 'شكراً لالتزامكم بالدفع',
                        }}
                        recipientEmail={payment.contract?.tenant?.email || undefined}
                        recipientPhone={payment.contract?.tenant?.phone}
                      />
                      <Button variant="ghost" size="icon" asChild title="عرض المستندات المرفقة" className="text-primary hover:text-primary">
                        <Link to={`/documents?type=payment&id=${payment.id}`}>
                          <FileText className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button variant="ghost" size="icon" asChild title="رفع مستند" className="text-primary hover:text-primary">
                        <Link to={`/documents?action=upload&type=payment&id=${payment.id}`}>
                          <Upload className="h-4 w-4" />
                        </Link>
                      </Button>
                      {payment.status !== 'paid' && canEdit && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => markAsPaid(payment)}
                          className="text-success hover:text-success hover:bg-success/10"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </Button>
                      )}
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(payment)}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      )}
                      {isAdmin && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>تأكيد الحذف</AlertDialogTitle>
                              <AlertDialogDescription>
                                هل أنت متأكد من حذف هذه الدفعة؟
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>إلغاء</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDelete(payment.id)}
                                className="bg-destructive hover:bg-destructive/90"
                              >
                                حذف
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
