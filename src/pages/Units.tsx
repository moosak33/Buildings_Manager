import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSystemSettings } from '@/hooks/useSystemSettings';
import { formatCurrency } from '@/lib/formatters';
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
  Home,
  Plus,
  Search,
  Edit2,
  Trash2,
  Building2,
  Filter,
  Loader2,
  FileText,
  PlusCircle,
  Eye,
  Wrench,
  Upload,
} from 'lucide-react';
import type { Unit, Building, UnitStatus, UnitType, Contract } from '@/types';
import { UNIT_STATUS_LABELS, UNIT_TYPE_LABELS } from '@/types';

export default function Units() {
  const { canEdit, isAdmin } = useAuth();
  const { currency } = useSystemSettings();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [units, setUnits] = useState<(Unit & { building: Building })[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || 'all');
  const [buildingFilter, setBuildingFilter] = useState<string>(searchParams.get('building') || 'all');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    building_id: '',
    unit_number: '',
    unit_type: 'apartment' as UnitType,
    area: '',
    floor: '',
    monthly_rent: '',
    description: '',
  });

  const fetchData = useCallback(async () => {
    try {
      const [unitsRes, buildingsRes, contractsRes] = await Promise.all([
        supabase
          .from('units')
          .select('*, building:buildings(*)')
          .order('unit_number', { ascending: true }),
        supabase.from('buildings').select('*').order('name'),
        supabase.from('contracts').select('*').eq('is_active', true),
      ]);

      if (unitsRes.error) throw unitsRes.error;
      if (buildingsRes.error) throw buildingsRes.error;
      if (contractsRes.error) throw contractsRes.error;

      setUnits(unitsRes.data as any || []);
      setBuildings(buildingsRes.data || []);
      setContracts(contractsRes.data || []);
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
  }, [toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      const bId = searchParams.get('building');
      if (bId) {
        setFormData(prev => ({ ...prev, building_id: bId }));
      }
      setIsDialogOpen(true);
    }
  }, [searchParams]);

  const getContractForUnit = (unitId: string) => {
    return contracts.find(c => c.unit_id === unitId);
  };

  const handleContractAction = (unit: Unit & { building: Building }) => {
    if (unit.status === 'vacant') {
      // Navigate to contracts page with unit pre-selected
      navigate(`/contracts?newContract=true&unitId=${unit.id}`);
    } else {
      // Navigate to contracts page filtered by this unit
      const contract = getContractForUnit(unit.id);
      if (contract) {
        navigate(`/contracts?contractId=${contract.id}`);
      } else {
        navigate('/contracts');
      }
    }
  };

  const getContractButtonText = (status: UnitStatus) => {
    switch (status) {
      case 'vacant':
        return 'إنشاء عقد';
      case 'rented':
        return 'تفاصيل العقد';
      case 'maintenance':
        return 'تفاصيل العقد';
      default:
        return 'العقد';
    }
  };

  const getContractButtonIcon = (status: UnitStatus) => {
    switch (status) {
      case 'vacant':
        return PlusCircle;
      case 'rented':
        return Eye;
      case 'maintenance':
        return Wrench;
      default:
        return FileText;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.building_id || !formData.unit_number) {
      toast({
        title: 'خطأ',
        description: 'يرجى ملء الحقول المطلوبة',
        variant: 'destructive',
      });
      return;
    }

    try {
      const unitData = {
        building_id: formData.building_id,
        unit_number: formData.unit_number,
        unit_type: formData.unit_type,
        area: formData.area ? parseFloat(formData.area) : null,
        floor: formData.floor ? parseInt(formData.floor) : null,
        monthly_rent: formData.monthly_rent ? parseFloat(formData.monthly_rent) : null,
        description: formData.description || null,
      };

      if (editingUnit) {
        const { error } = await supabase
          .from('units')
          .update(unitData)
          .eq('id', editingUnit.id);

        if (error) throw error;

        toast({
          title: 'تم التحديث',
          description: 'تم تحديث بيانات الوحدة بنجاح',
        });
      } else {
        const { error } = await supabase.from('units').insert(unitData);

        if (error) throw error;

        toast({
          title: 'تمت الإضافة',
          description: 'تم إضافة الوحدة بنجاح',
        });
      }

      resetForm();
      fetchData();
    } catch (error: any) {
      console.error('Error saving unit:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ أثناء حفظ البيانات',
        variant: 'destructive',
      });
    }
  };

  const resetForm = () => {
    setIsDialogOpen(false);
    setEditingUnit(null);
    setFormData({
      building_id: '',
      unit_number: '',
      unit_type: 'apartment',
      area: '',
      floor: '',
      monthly_rent: '',
      description: '',
    });
  };

  const handleEdit = (unit: Unit) => {
    setEditingUnit(unit);
    setFormData({
      building_id: unit.building_id,
      unit_number: unit.unit_number,
      unit_type: unit.unit_type,
      area: unit.area?.toString() || '',
      floor: unit.floor?.toString() || '',
      monthly_rent: unit.monthly_rent?.toString() || '',
      description: unit.description || '',
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from('units').delete().eq('id', id);

      if (error) throw error;

      toast({
        title: 'تم الحذف',
        description: 'تم حذف الوحدة بنجاح',
      });

      fetchData();
    } catch (error: any) {
      console.error('Error deleting unit:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ أثناء حذف الوحدة',
        variant: 'destructive',
      });
    }
  };

  const filteredUnits = units
    .filter((unit) => {
      const matchesSearch =
        unit.unit_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        unit.building?.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || unit.status === statusFilter;
      const matchesBuilding = buildingFilter === 'all' || unit.building_id === buildingFilter;
      return matchesSearch && matchesStatus && matchesBuilding;
    })
    .sort((a, b) => a.unit_number.localeCompare(b.unit_number, undefined, { numeric: true }));

  const getStatusColor = (status: UnitStatus) => {
    switch (status) {
      case 'rented':
        return 'bg-success/10 text-success border-0';
      case 'vacant':
        return 'bg-warning/10 text-warning border-0';
      case 'maintenance':
        return 'bg-info/10 text-info border-0';
    }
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
          <h1 className="text-3xl font-bold text-foreground">الوحدات</h1>
          <p className="text-muted-foreground">إدارة وتتبع جميع وحدات المباني</p>
        </div>

        {canEdit && (
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            if (!open) resetForm();
            else setIsDialogOpen(true);
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 ml-2" />
                إضافة وحدة
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>
                  {editingUnit ? 'تعديل الوحدة' : 'إضافة وحدة جديدة'}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="building_id">المبنى *</Label>
                    <Select
                      value={formData.building_id}
                      onValueChange={(value) => setFormData({ ...formData, building_id: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر المبنى" />
                      </SelectTrigger>
                      <SelectContent>
                        {buildings.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="unit_number">رقم الوحدة *</Label>
                    <Input
                      id="unit_number"
                      value={formData.unit_number}
                      onChange={(e) => setFormData({ ...formData, unit_number: e.target.value })}
                      placeholder="مثال: 101"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="unit_type">نوع الوحدة</Label>
                    <Select
                      value={formData.unit_type}
                      onValueChange={(value: UnitType) => setFormData({ ...formData, unit_type: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(UNIT_TYPE_LABELS).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="floor">الطابق</Label>
                    <Input
                      id="floor"
                      type="number"
                      value={formData.floor}
                      onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                      placeholder="رقم الطابق"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="area">المساحة (م²)</Label>
                    <Input
                      id="area"
                      type="number"
                      step="0.01"
                      value={formData.area}
                      onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                      placeholder="المساحة"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="monthly_rent">الإيجار الشهري</Label>
                    <Input
                      id="monthly_rent"
                      type="number"
                      step="0.01"
                      value={formData.monthly_rent}
                      onChange={(e) => setFormData({ ...formData, monthly_rent: e.target.value })}
                      placeholder="المبلغ بالريال"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">الوصف</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="وصف الوحدة"
                    rows={2}
                  />
                </div>

                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={resetForm}>
                    إلغاء
                  </Button>
                  <Button type="submit">
                    {editingUnit ? 'تحديث' : 'إضافة'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="بحث عن وحدة..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pr-10"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <Filter className="h-4 w-4 ml-2" />
            <SelectValue placeholder="الحالة" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">جميع الحالات</SelectItem>
            {Object.entries(UNIT_STATUS_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={buildingFilter} onValueChange={setBuildingFilter}>
          <SelectTrigger className="w-[180px]">
            <Building2 className="h-4 w-4 ml-2" />
            <SelectValue placeholder="المبنى" />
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
      </div>

      {/* Units Grid */}
      {filteredUnits.length === 0 ? (
        <Card className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] overflow-hidden">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Home className="h-16 w-16 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">لا توجد وحدات</h3>
            <p className="text-muted-foreground text-center mb-4">
              {searchQuery || statusFilter !== 'all' || buildingFilter !== 'all'
                ? 'لم يتم العثور على نتائج'
                : 'ابدأ بإضافة أول وحدة'}
            </p>
            {canEdit && !searchQuery && statusFilter === 'all' && buildingFilter === 'all' && (
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="h-4 w-4 ml-2" />
                إضافة وحدة
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredUnits.map((unit) => (
            <Card key={unit.id} className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] hover:shadow-[0_16px_40px_rgba(15,23,42,0.10)] hover:-translate-y-1 transition-all overflow-hidden">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <Home className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-base">وحدة {unit.unit_number}</CardTitle>
                      <p className="text-sm text-muted-foreground">{unit.building?.name}</p>
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(unit)}>
                        <Edit2 className="h-3 w-3" />
                      </Button>
                      {isAdmin && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive">
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>تأكيد الحذف</AlertDialogTitle>
                              <AlertDialogDescription>
                                هل أنت متأكد من حذف هذه الوحدة؟
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>إلغاء</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDelete(unit.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                حذف
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  )}
                </div>
              </CardHeader>

              <CardContent>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">النوع</span>
                    <span>{UNIT_TYPE_LABELS[unit.unit_type]}</span>
                  </div>
                  {unit.area && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">المساحة</span>
                      <span>{unit.area} م²</span>
                    </div>
                  )}
                  {unit.monthly_rent && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">الإيجار</span>
                      <span>{formatCurrency(unit.monthly_rent, currency)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between mt-3 pt-3 border-t">
                    <Badge className={getStatusColor(unit.status)}>
                      {UNIT_STATUS_LABELS[unit.status]}
                    </Badge>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" asChild title="عرض المستندات">
                        <Link to={`/documents?type=unit&id=${unit.id}`}>
                          <FileText className="h-4 w-4 text-muted-foreground" />
                        </Link>
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" asChild title="رفع مستند">
                        <Link to={`/documents?action=upload&type=unit&id=${unit.id}`}>
                          <Upload className="h-4 w-4 text-muted-foreground" />
                        </Link>
                      </Button>
                      <Button
                        variant={unit.status === 'vacant' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => handleContractAction(unit)}
                        className="gap-1 h-8"
                      >
                        {(() => {
                          const Icon = getContractButtonIcon(unit.status);
                          return <Icon className="h-3.5 w-3.5" />;
                        })()}
                        {getContractButtonText(unit.status)}
                      </Button>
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
