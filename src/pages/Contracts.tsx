import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSystemSettings } from '@/hooks/useSystemSettings';
import { formatCurrency, formatDate } from '@/lib/formatters';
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
  FileText,
  Plus,
  Search,
  Edit2,
  Trash2,
  Calendar,
  Home,
  Users,
  Loader2,
  CheckCircle,
  XCircle,
  RefreshCw,
  CalendarDays,
  Share2,
  UserPlus,
  Upload,
  CheckCircle2,
  AlertCircle,
  DollarSign
} from 'lucide-react';
import PaymentSchedule from '@/components/contracts/PaymentSchedule';
import DocumentActions, { DocumentData } from '@/components/shared/DocumentActions';
import type { Contract, Unit, Tenant, Building } from '@/types';

export default function Contracts() {
  const { canEdit, isAdmin, user } = useAuth();
  const { toast } = useToast();
  const { currency, date_format } = useSystemSettings();
  const [searchParams] = useSearchParams();
  const [contracts, setContracts] = useState<(Contract & { unit: Unit & { building: Building }; tenant: Tenant })[]>([]);
  const [units, setUnits] = useState<(Unit & { building: Building })[]>([]);
  const [allUnits, setAllUnits] = useState<(Unit & { building: Building })[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || 'all');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [highlightedContractId, setHighlightedContractId] = useState<string | null>(null);
  const [hasOpenedContractId, setHasOpenedContractId] = useState<string | null>(null);
  const [renewingContract, setRenewingContract] = useState<(Contract & { unit: Unit & { building: Building }; tenant: Tenant }) | null>(null);
  const [isRenewDialogOpen, setIsRenewDialogOpen] = useState(false);
  const [renewFormData, setRenewFormData] = useState({
    new_monthly_rent: '',
    new_end_date: '',
    extend_months: '12',
  });
  const [scheduleContract, setScheduleContract] = useState<(Contract & { unit: Unit & { building: Building }; tenant: Tenant }) | null>(null);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);

  // New Tenant state
  const [isNewTenantDialogOpen, setIsNewTenantDialogOpen] = useState(false);
  const [isSubmittingTenant, setIsSubmittingTenant] = useState(false);
  const [newTenantData, setNewTenantData] = useState({
    full_name: '',
    id_number: '',
    phone: '',
    email: '',
  });

  // Form state
  const [formData, setFormData] = useState({
    unit_id: '',
    tenant_id: '',
    start_date: '',
    end_date: '',
    duration_months: '',
    monthly_rent: '',
    deposit_amount: '',
    payment_day: '1',
    activity: '',
    notes: '',
  });

  // Auto-calculate end_date when start_date or duration_months changes
  const handleDurationChange = (months: string) => {
    setFormData(prev => {
      const updated = { ...prev, duration_months: months };
      if (prev.start_date && months) {
        const start = new Date(prev.start_date);
        start.setMonth(start.getMonth() + parseInt(months));
        updated.end_date = start.toISOString().split('T')[0];
      }
      return updated;
    });
  };

  const handleStartDateChange = (date: string) => {
    setFormData(prev => {
      const updated = { ...prev, start_date: date };
      if (date && prev.duration_months) {
        const start = new Date(date);
        start.setMonth(start.getMonth() + parseInt(prev.duration_months));
        updated.end_date = start.toISOString().split('T')[0];
      }
      return updated;
    });
  };

  // Handle URL params for new contract or viewing specific contract
  useEffect(() => {
    const newContract = searchParams.get('newContract');
    const unitId = searchParams.get('unitId');
    const contractId = searchParams.get('contractId');

    if (newContract === 'true' && unitId && !isLoading) {
      // Open dialog with unit pre-selected
      const selectedUnit = allUnits.find(u => u.id === unitId);
      if (selectedUnit) {
        setFormData(prev => ({
          ...prev,
          unit_id: unitId,
          monthly_rent: selectedUnit.monthly_rent?.toString() || '',
        }));
        setIsDialogOpen(true);
      }
    }

    if (contractId && !isLoading && contracts.length > 0 && hasOpenedContractId !== contractId) {
      setHasOpenedContractId(contractId);
      setHighlightedContractId(contractId);
      
      const selectedContract = contracts.find(c => c.id === contractId);
      if (selectedContract) {
        setScheduleContract(selectedContract);
        setIsScheduleOpen(true);
      }

      // Scroll to the contract after a short delay
      setTimeout(() => {
        const element = document.getElementById(`contract-${contractId}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 500);
    }
  }, [searchParams, isLoading, allUnits, contracts, hasOpenedContractId]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [contractsRes, unitsRes, allUnitsRes, tenantsRes] = await Promise.all([
        supabase
          .from('contracts')
          .select('*, unit:units(*, building:buildings(*)), tenant:tenants(*)')
          .order('created_at', { ascending: false }),
        supabase
          .from('units')
          .select('*, building:buildings(*)')
          .eq('status', 'vacant')
          .order('unit_number'),
        supabase
          .from('units')
          .select('*, building:buildings(*)')
          .order('unit_number'),
        supabase.from('tenants').select('*').order('full_name'),
      ]);

      if (contractsRes.error) throw contractsRes.error;
      if (unitsRes.error) throw unitsRes.error;
      if (allUnitsRes.error) throw allUnitsRes.error;
      if (tenantsRes.error) throw tenantsRes.error;

      setContracts(contractsRes.data as any || []);
      setUnits(unitsRes.data as any || []);
      setAllUnits(allUnitsRes.data as any || []);
      setTenants(tenantsRes.data || []);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.unit_id || !formData.tenant_id || !formData.start_date || !formData.end_date || !formData.monthly_rent) {
      toast({
        title: 'خطأ',
        description: 'يرجى ملء الحقول المطلوبة',
        variant: 'destructive',
      });
      return;
    }

    try {
      const contractData = {
        unit_id: formData.unit_id,
        tenant_id: formData.tenant_id,
        start_date: formData.start_date,
        end_date: formData.end_date,
        monthly_rent: parseFloat(formData.monthly_rent),
        deposit_amount: formData.deposit_amount ? parseFloat(formData.deposit_amount) : 0,
        payment_day: parseInt(formData.payment_day),
        activity: formData.activity || null,
        notes: formData.notes || null,
        is_active: true,
        created_by: user?.id,
      };

      if (editingContract) {
        const { error } = await supabase
          .from('contracts')
          .update(contractData)
          .eq('id', editingContract.id);

        if (error) throw error;

        toast({
          title: 'تم التحديث',
          description: 'تم تحديث بيانات العقد بنجاح',
        });
      } else {
        // Create contract and update unit status
        const { error: contractError } = await supabase.from('contracts').insert(contractData);

        if (contractError) throw contractError;

        // Update unit status to rented
        const { error: unitError } = await supabase
          .from('units')
          .update({ status: 'rented' })
          .eq('id', formData.unit_id);

        if (unitError) throw unitError;

        toast({
          title: 'تمت الإضافة',
          description: 'تم إضافة العقد بنجاح',
        });
      }

      resetForm();
      fetchData();
    } catch (error: any) {
      console.error('Error saving contract:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ أثناء حفظ البيانات',
        variant: 'destructive',
      });
    }
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTenantData.full_name || !newTenantData.id_number || !newTenantData.phone) {
      toast({
        title: 'خطأ',
        description: 'يرجى ملء الحقول المطلوبة',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmittingTenant(true);
    try {
      const { data, error } = await supabase
        .from('tenants')
        .insert([{
          full_name: newTenantData.full_name,
          id_number: newTenantData.id_number,
          phone: newTenantData.phone,
          email: newTenantData.email || null,
        }])
        .select()
        .single();

      if (error) throw error;

      toast({
        title: 'تمت الإضافة',
        description: 'تم إضافة المستأجر بنجاح',
      });

      setTenants(prev => [...prev, data as any]);
      setFormData(prev => ({ ...prev, tenant_id: data.id }));
      setIsNewTenantDialogOpen(false);
      setNewTenantData({ full_name: '', id_number: '', phone: '', email: '' });
    } catch (error: any) {
      console.error('Error creating tenant:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ أثناء إضافة المستأجر',
        variant: 'destructive',
      });
    } finally {
      setIsSubmittingTenant(false);
    }
  };

  const resetForm = () => {
    setIsDialogOpen(false);
    setEditingContract(null);
    setFormData({
      unit_id: '',
      tenant_id: '',
      start_date: '',
      end_date: '',
      duration_months: '',
      monthly_rent: '',
      deposit_amount: '',
      payment_day: '1',
      activity: '',
      notes: '',
    });
  };

  const handleEdit = (contract: Contract) => {
    setEditingContract(contract);
    setFormData({
      unit_id: contract.unit_id,
      tenant_id: contract.tenant_id,
      start_date: contract.start_date,
      end_date: contract.end_date,
      duration_months: '',
      monthly_rent: contract.monthly_rent.toString(),
      deposit_amount: contract.deposit_amount.toString(),
      payment_day: contract.payment_day.toString(),
      activity: contract.activity || '',
      notes: contract.notes || '',
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (contract: Contract) => {
    try {
      const { error: contractError } = await supabase.from('contracts').delete().eq('id', contract.id);

      if (contractError) throw contractError;

      // Update unit status back to vacant
      const { error: unitError } = await supabase
        .from('units')
        .update({ status: 'vacant' })
        .eq('id', contract.unit_id);

      if (unitError) throw unitError;

      toast({
        title: 'تم الحذف',
        description: 'تم حذف العقد بنجاح',
      });

      fetchData();
    } catch (error: any) {
      console.error('Error deleting contract:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ أثناء حذف العقد',
        variant: 'destructive',
      });
    }
  };

  const toggleContractStatus = async (contract: Contract) => {
    try {
      const newStatus = !contract.is_active;
      
      const { error } = await supabase
        .from('contracts')
        .update({ is_active: newStatus })
        .eq('id', contract.id);

      if (error) throw error;

      // Update unit status
      const { error: unitError } = await supabase
        .from('units')
        .update({ status: newStatus ? 'rented' : 'vacant' })
        .eq('id', contract.unit_id);

      if (unitError) throw unitError;

      toast({
        title: 'تم التحديث',
        description: newStatus ? 'تم تفعيل العقد' : 'تم إلغاء تفعيل العقد',
      });

      fetchData();
    } catch (error: any) {
      console.error('Error updating contract:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ',
        variant: 'destructive',
      });
    }
  };

  const handleRenewContract = (contract: Contract & { unit: Unit & { building: Building }; tenant: Tenant }) => {
    setRenewingContract(contract);
    
    // Calculate new end date (add 12 months by default)
    const currentEndDate = new Date(contract.end_date);
    const newEndDate = new Date(currentEndDate);
    newEndDate.setMonth(newEndDate.getMonth() + 12);
    
    setRenewFormData({
      new_monthly_rent: contract.monthly_rent.toString(),
      new_end_date: newEndDate.toISOString().split('T')[0],
      extend_months: '12',
    });
    setIsRenewDialogOpen(true);
  };

  const handleExtendMonthsChange = (months: string) => {
    if (!renewingContract) return;
    
    const currentEndDate = new Date(renewingContract.end_date);
    const newEndDate = new Date(currentEndDate);
    newEndDate.setMonth(newEndDate.getMonth() + parseInt(months));
    
    setRenewFormData(prev => ({
      ...prev,
      extend_months: months,
      new_end_date: newEndDate.toISOString().split('T')[0],
    }));
  };

  const handleRenewSubmit = async () => {
    if (!renewingContract) return;

    try {
      // Deactivate old contract
      await supabase
        .from('contracts')
        .update({ is_active: false })
        .eq('id', renewingContract.id);

      // Create new renewed contract
      const { error } = await supabase.from('contracts').insert({
        unit_id: renewingContract.unit_id,
        tenant_id: renewingContract.tenant_id,
        start_date: renewingContract.end_date, // Start from old end date
        end_date: renewFormData.new_end_date,
        monthly_rent: parseFloat(renewFormData.new_monthly_rent),
        deposit_amount: renewingContract.deposit_amount,
        payment_day: renewingContract.payment_day,
        notes: `تجديد للعقد السابق. ${renewingContract.notes || ''}`.trim(),
        is_active: true,
        created_by: user?.id,
      });

      if (error) throw error;

      toast({
        title: 'تم التجديد',
        description: 'تم تجديد العقد بنجاح',
      });

      setIsRenewDialogOpen(false);
      setRenewingContract(null);
      fetchData();
    } catch (error: any) {
      console.error('Error renewing contract:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ أثناء تجديد العقد',
        variant: 'destructive',
      });
    }
  };

  const isExpiringSoon = (endDate: string) => {
    const end = new Date(endDate);
    const now = new Date();
    const diffDays = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays <= 30 && diffDays > 0;
  };

  const isExpired = (endDate: string) => {
    return new Date(endDate) < new Date();
  };

  const filteredContracts = contracts.filter((contract) => {
    const matchesSearch =
      contract.tenant?.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contract.unit?.unit_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contract.unit?.building?.name.toLowerCase().includes(searchQuery.toLowerCase());
      
    let matchesStatus = true;
    if (statusFilter === 'active') {
      matchesStatus = contract.is_active && !isExpired(contract.end_date);
    } else if (statusFilter === 'inactive') {
      matchesStatus = !contract.is_active;
    } else if (statusFilter === 'expired') {
      matchesStatus = isExpired(contract.end_date);
    } else if (statusFilter === 'expiring_soon') {
      matchesStatus = contract.is_active && isExpiringSoon(contract.end_date);
    }

    return matchesSearch && matchesStatus;
  });

  const fmtDate = (date: string) => formatDate(date, date_format);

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
          <h1 className="text-3xl font-bold text-foreground">العقود</h1>
          <p className="text-muted-foreground">إدارة عقود الإيجار</p>
        </div>

        {canEdit && (
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            if (!open) resetForm();
            else setIsDialogOpen(true);
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 ml-2" />
                إضافة عقد
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[550px]">
              <DialogHeader>
                <DialogTitle>
                  {editingContract ? 'تعديل العقد' : 'إضافة عقد جديد'}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="unit_id">الوحدة *</Label>
                    <Select
                      value={formData.unit_id}
                      onValueChange={(value) => setFormData({ ...formData, unit_id: value })}
                      disabled={!!editingContract}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر الوحدة" />
                      </SelectTrigger>
                      <SelectContent>
                        {units.map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.building?.name} - وحدة {u.unit_number}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="tenant_id">المستأجر *</Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs"
                        onClick={() => setIsNewTenantDialogOpen(true)}
                      >
                        <UserPlus className="h-3 w-3 ml-1" />
                        إضافة مستأجر جديد
                      </Button>
                    </div>
                    <Select
                      value={formData.tenant_id}
                      onValueChange={(value) => setFormData({ ...formData, tenant_id: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر المستأجر" />
                      </SelectTrigger>
                      <SelectContent>
                        {tenants.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.full_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="start_date">تاريخ البداية *</Label>
                    <Input
                      id="start_date"
                      type="date"
                      value={formData.start_date}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="duration_months">مدة العقد (شهر)</Label>
                    <Select
                      value={formData.duration_months}
                      onValueChange={handleDurationChange}
                    >
                      <SelectTrigger id="duration_months">
                        <SelectValue placeholder="اختر المدة" />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                          <SelectItem key={m} value={m.toString()}>
                            {m} {m === 1 ? 'شهر' : 'شهر'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="end_date">تاريخ النهاية *</Label>
                  <Input
                    id="end_date"
                    type="date"
                    value={formData.end_date}
                    onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                    className={formData.duration_months ? 'border-primary/50 bg-primary/5' : ''}
                  />
                  {formData.duration_months && formData.start_date && (
                    <p className="text-xs text-muted-foreground">
                      تم حسابه تلقائياً بناءً على مدة {formData.duration_months} شهر – يمكنك تعديله يدوياً
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="monthly_rent">الإيجار الشهري *</Label>
                    <Input
                      id="monthly_rent"
                      type="number"
                      step="0.01"
                      value={formData.monthly_rent}
                      onChange={(e) => setFormData({ ...formData, monthly_rent: e.target.value })}
                      placeholder="المبلغ"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="deposit_amount">مبلغ التأمين</Label>
                    <Input
                      id="deposit_amount"
                      type="number"
                      step="0.01"
                      value={formData.deposit_amount}
                      onChange={(e) => setFormData({ ...formData, deposit_amount: e.target.value })}
                      placeholder="التأمين"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="payment_day">يوم الدفع</Label>
                    <Select
                      value={formData.payment_day}
                      onValueChange={(value) => setFormData({ ...formData, payment_day: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                          <SelectItem key={day} value={day.toString()}>
                            {day}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="activity">النشاط</Label>
                  <Input
                    id="activity"
                    value={formData.activity}
                    onChange={(e) => setFormData({ ...formData, activity: e.target.value })}
                    placeholder="مثال: تجاري، سكني، كوفي شوب..."
                  />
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
                    {editingContract ? 'تحديث' : 'إضافة'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}

        {/* New Tenant Dialog */}
        <Dialog open={isNewTenantDialogOpen} onOpenChange={(open) => {
          if (!open) {
            setIsNewTenantDialogOpen(false);
            setNewTenantData({ full_name: '', id_number: '', phone: '', email: '' });
          } else {
            setIsNewTenantDialogOpen(true);
          }
        }}>
          <DialogContent className="sm:max-w-[425px] z-[60]">
            <DialogHeader>
              <DialogTitle>إضافة مستأجر جديد</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateTenant} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="new_tenant_name">الاسم الكامل *</Label>
                <Input
                  id="new_tenant_name"
                  value={newTenantData.full_name}
                  onChange={(e) => setNewTenantData({ ...newTenantData, full_name: e.target.value })}
                  placeholder="اسم المستأجر الثلاثي"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new_tenant_id">رقم الهوية / السجل التجاري *</Label>
                <Input
                  id="new_tenant_id"
                  value={newTenantData.id_number}
                  onChange={(e) => setNewTenantData({ ...newTenantData, id_number: e.target.value })}
                  placeholder="رقم البطاقة الشخصية أو السجل"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new_tenant_phone">رقم الهاتف *</Label>
                <Input
                  id="new_tenant_phone"
                  value={newTenantData.phone}
                  onChange={(e) => setNewTenantData({ ...newTenantData, phone: e.target.value })}
                  placeholder="رقم التواصل"
                  dir="ltr"
                  className="text-right"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new_tenant_email">البريد الإلكتروني</Label>
                <Input
                  id="new_tenant_email"
                  type="email"
                  value={newTenantData.email}
                  onChange={(e) => setNewTenantData({ ...newTenantData, email: e.target.value })}
                  placeholder="example@email.com"
                  dir="ltr"
                  className="text-right"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => {
                    setIsNewTenantDialogOpen(false);
                    setNewTenantData({ full_name: '', id_number: '', phone: '', email: '' });
                  }}
                  disabled={isSubmittingTenant}
                >
                  إلغاء
                </Button>
                <Button type="submit" disabled={isSubmittingTenant}>
                  {isSubmittingTenant ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : null}
                  إضافة المستأجر
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
            <FileText className="h-5 w-5 text-blue-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">إجمالي العقود</p>
            <p className="text-lg font-bold truncate text-slate-800">{contracts.length}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-5 w-5 text-green-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">عقود نشطة</p>
            <p className="text-lg font-bold truncate text-green-700">
              {contracts.filter(c => c.is_active && !isExpired(c.end_date)).length}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
            <AlertCircle className="h-5 w-5 text-red-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">عقود منتهية</p>
            <p className="text-lg font-bold truncate text-red-700">
              {contracts.filter(c => isExpired(c.end_date)).length}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center shrink-0">
            <DollarSign className="h-5 w-5 text-indigo-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">قيمة الإيجارات (النشطة)</p>
            <p className="text-lg font-bold truncate text-slate-800">
              {formatCurrency(contracts.filter(c => c.is_active && !isExpired(c.end_date)).reduce((sum, c) => sum + (c.monthly_rent || 0), 0), currency)}
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="بحث عن عقد..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pr-10"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="الحالة" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">جميع العقود</SelectItem>
            <SelectItem value="active">نشط</SelectItem>
            <SelectItem value="inactive">غير نشط</SelectItem>
            <SelectItem value="expired">منتهي</SelectItem>
            <SelectItem value="expiring_soon">ينتهي قريباً (30 يوم)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Contracts List */}
      {filteredContracts.length === 0 ? (
        <Card className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] overflow-hidden">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-16 w-16 text-slate-300 mb-4" />
            <h3 className="text-lg font-medium text-slate-700 mb-2">لا توجد عقود</h3>
            <p className="text-slate-500 text-center mb-4">
              {searchQuery || statusFilter !== 'all' ? 'لم يتم العثور على نتائج' : 'ابدأ بإضافة أول عقد'}
            </p>
            {canEdit && !searchQuery && statusFilter === 'all' && (
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="h-4 w-4 ml-2" />
                إضافة عقد
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredContracts.map((contract) => (
            <Card 
              key={contract.id} 
              id={`contract-${contract.id}`}
              className={`bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] hover:shadow-[0_16px_40px_rgba(15,23,42,0.10)] transition-all overflow-hidden ${
                highlightedContractId === contract.id 
                  ? 'ring-2 ring-primary' 
                  : 'hover:-translate-y-1'
              }`}
            >
              <CardContent className="p-4">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div 
                      className="p-3 rounded-lg bg-primary/10 cursor-pointer hover:bg-primary/20 transition-colors"
                      onClick={() => {
                        setScheduleContract(contract);
                        setIsScheduleOpen(true);
                      }}
                      title="عرض تفاصيل العقد والدفعات"
                    >
                      <FileText className="h-6 w-6 text-primary" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{contract.tenant?.full_name}</h3>
                        <Badge className={contract.is_active ? 'bg-success/10 text-success border-0' : 'bg-muted text-muted-foreground border-0'}>
                          {contract.is_active ? 'نشط' : 'غير نشط'}
                        </Badge>
                        {isExpired(contract.end_date) && (
                          <Badge className="bg-destructive/10 text-destructive border-0">منتهي</Badge>
                        )}
                        {isExpiringSoon(contract.end_date) && !isExpired(contract.end_date) && (
                          <Badge className="bg-warning/10 text-warning border-0">ينتهي قريباً</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Home className="h-4 w-4" />
                          {contract.unit?.building?.name} - وحدة {contract.unit?.unit_number}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          {fmtDate(contract.start_date)} - {fmtDate(contract.end_date)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-left">
                      <p className="text-sm text-muted-foreground">الإيجار الشهري</p>
                      <p className="text-lg font-bold text-primary">
                        {formatCurrency(contract.monthly_rent, currency)}
                      </p>
                    </div>

                    <div className="flex gap-1">
                      <DocumentActions
                        documentData={{
                          title: 'عقد إيجار',
                          subtitle: `${contract.tenant?.full_name} - ${contract.unit?.building?.name}`,
                          date: fmtDate(new Date().toISOString().split('T')[0]),
                          sections: [
                            { label: 'المستأجر', value: contract.tenant?.full_name || '' },
                            { label: 'رقم الهوية', value: contract.tenant?.id_number || '' },
                            { label: 'المبنى', value: contract.unit?.building?.name || '' },
                            { label: 'الوحدة', value: contract.unit?.unit_number || '' },
                            { label: 'تاريخ البداية', value: fmtDate(contract.start_date) },
                            { label: 'تاريخ النهاية', value: fmtDate(contract.end_date) },
                            { label: 'الإيجار الشهري', value: formatCurrency(contract.monthly_rent, currency) },
                            { label: 'مبلغ التأمين', value: formatCurrency(contract.deposit_amount ?? 0, currency) },
                            { label: 'يوم الدفع', value: `${contract.payment_day}` },
                            { label: 'الحالة', value: contract.is_active ? 'نشط' : 'غير نشط' },
                          ],
                          footer: contract.notes || '',
                        }}
                        recipientEmail={contract.tenant?.email || undefined}
                        recipientPhone={contract.tenant?.phone}
                      />
                      <Button variant="ghost" size="icon" asChild title="عرض المستندات المرفقة" className="text-primary hover:text-primary">
                        <Link to={`/documents?type=contract&id=${contract.id}`}>
                          <FileText className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button variant="ghost" size="icon" asChild title="رفع مستند" className="text-primary hover:text-primary">
                        <Link to={`/documents?action=upload&type=contract&id=${contract.id}`}>
                          <Upload className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setScheduleContract(contract);
                          setIsScheduleOpen(true);
                        }}
                        title="جدولة الدفعات"
                        className="text-primary hover:text-primary"
                      >
                        <CalendarDays className="h-4 w-4" />
                      </Button>
                      {canEdit && (
                        <>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRenewContract(contract)}
                          title="تجديد العقد"
                          className="text-primary hover:text-primary"
                        >
                          <RefreshCw className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => toggleContractStatus(contract)}
                          title={contract.is_active ? 'إلغاء التفعيل' : 'تفعيل'}
                        >
                          {contract.is_active ? (
                            <XCircle className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <CheckCircle className="h-4 w-4 text-success" />
                          )}
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(contract)}>
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        {isAdmin && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>تأكيد الحذف</AlertDialogTitle>
                                <AlertDialogDescription>
                                  هل أنت متأكد من حذف هذا العقد؟
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>إلغاء</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDelete(contract)}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  حذف
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Renew Contract Dialog */}
      <Dialog open={isRenewDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsRenewDialogOpen(false);
          setRenewingContract(null);
        }
      }}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>تجديد العقد</DialogTitle>
          </DialogHeader>
          {renewingContract && (
            <div className="space-y-4 mt-4">
              <div className="p-4 bg-muted rounded-lg space-y-2">
                <p className="text-sm text-muted-foreground">معلومات العقد الحالي</p>
                <div className="flex justify-between">
                  <span>المستأجر:</span>
                  <span className="font-medium">{renewingContract.tenant?.full_name}</span>
                </div>
                <div className="flex justify-between">
                  <span>الوحدة:</span>
                  <span className="font-medium">{renewingContract.unit?.building?.name} - {renewingContract.unit?.unit_number}</span>
                </div>
                <div className="flex justify-between">
                  <span>تاريخ الانتهاء:</span>
                  <span className="font-medium">{fmtDate(renewingContract.end_date)}</span>
                </div>
                <div className="flex justify-between">
                  <span>الإيجار الحالي:</span>
                  <span className="font-medium">{formatCurrency(renewingContract.monthly_rent, currency)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="extend_months">مدة التجديد</Label>
                <Select
                  value={renewFormData.extend_months}
                  onValueChange={handleExtendMonthsChange}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="6">6 أشهر</SelectItem>
                    <SelectItem value="12">سنة</SelectItem>
                    <SelectItem value="24">سنتين</SelectItem>
                    <SelectItem value="36">3 سنوات</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="new_end_date">تاريخ النهاية الجديد</Label>
                <Input
                  id="new_end_date"
                  type="date"
                  value={renewFormData.new_end_date}
                  onChange={(e) => setRenewFormData({ ...renewFormData, new_end_date: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="new_monthly_rent">الإيجار الشهري الجديد</Label>
                <Input
                  id="new_monthly_rent"
                  type="number"
                  step="0.01"
                  value={renewFormData.new_monthly_rent}
                  onChange={(e) => setRenewFormData({ ...renewFormData, new_monthly_rent: e.target.value })}
                  placeholder="الإيجار الجديد"
                />
              </div>

              <div className="flex gap-2 justify-end mt-6">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsRenewDialogOpen(false);
                    setRenewingContract(null);
                  }}
                >
                  إلغاء
                </Button>
                <Button onClick={handleRenewSubmit}>
                  تجديد العقد
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Payment Schedule Dialog */}
      {scheduleContract && (
        <PaymentSchedule
          contract={scheduleContract}
          open={isScheduleOpen}
          onOpenChange={(open) => {
            setIsScheduleOpen(open);
            if (!open) setScheduleContract(null);
          }}
        />
      )}
    </div>
  );
}
