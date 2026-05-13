import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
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
  Building2,
  Plus,
  Search,
  Edit2,
  Trash2,
  MapPin,
  Home,
  Loader2,
  FileText,
  Upload,
} from 'lucide-react';
import type { Building } from '@/types';

export default function Buildings() {
  const { canEdit, isAdmin, user } = useAuth();
  const { toast } = useToast();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBuilding, setEditingBuilding] = useState<Building | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    city: '',
    description: '',
  });

  useEffect(() => {
    fetchBuildings();
  }, []);

  const fetchBuildings = async () => {
    try {
      const { data, error } = await supabase
        .from('buildings')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      setBuildings(data || []);
    } catch (error) {
      console.error('Error fetching buildings:', error);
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

    if (!formData.name.trim()) {
      toast({
        title: 'خطأ',
        description: 'يرجى إدخال اسم المبنى',
        variant: 'destructive',
      });
      return;
    }

    try {
      if (editingBuilding) {
        const { error } = await supabase
          .from('buildings')
          .update({
            name: formData.name,
            address: formData.address || null,
            city: formData.city || null,
            description: formData.description || null,
          })
          .eq('id', editingBuilding.id);

        if (error) throw error;

        toast({
          title: 'تم التحديث',
          description: 'تم تحديث بيانات المبنى بنجاح',
        });
      } else {
        const { error } = await supabase.from('buildings').insert({
          name: formData.name,
          address: formData.address || null,
          city: formData.city || null,
          description: formData.description || null,
          created_by: user?.id,
        });

        if (error) throw error;

        toast({
          title: 'تمت الإضافة',
          description: 'تم إضافة المبنى بنجاح',
        });
      }

      setIsDialogOpen(false);
      setEditingBuilding(null);
      setFormData({ name: '', address: '', city: '', description: '' });
      fetchBuildings();
    } catch (error: any) {
      console.error('Error saving building:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ أثناء حفظ البيانات',
        variant: 'destructive',
      });
    }
  };

  const handleEdit = (building: Building) => {
    setEditingBuilding(building);
    setFormData({
      name: building.name,
      address: building.address || '',
      city: building.city || '',
      description: building.description || '',
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from('buildings').delete().eq('id', id);

      if (error) throw error;

      toast({
        title: 'تم الحذف',
        description: 'تم حذف المبنى بنجاح',
      });

      fetchBuildings();
    } catch (error: any) {
      console.error('Error deleting building:', error);
      toast({
        title: 'خطأ',
        description: error.message || 'حدث خطأ أثناء حذف المبنى',
        variant: 'destructive',
      });
    }
  };

  const filteredBuildings = buildings.filter(
    (b) =>
      b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.address?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.city?.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
          <h1 className="text-3xl font-bold text-foreground">المباني</h1>
          <p className="text-muted-foreground">إدارة جميع المباني والعقارات</p>
        </div>

        {canEdit && (
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) {
              setEditingBuilding(null);
              setFormData({ name: '', address: '', city: '', description: '' });
            }
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 ml-2" />
                إضافة مبنى
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>
                  {editingBuilding ? 'تعديل المبنى' : 'إضافة مبنى جديد'}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="name">اسم المبنى *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="أدخل اسم المبنى"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address">العنوان</Label>
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="أدخل العنوان"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="city">المدينة</Label>
                  <Input
                    id="city"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="أدخل المدينة"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">الوصف</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="أدخل وصف المبنى"
                    rows={3}
                  />
                </div>

                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                    إلغاء
                  </Button>
                  <Button type="submit">
                    {editingBuilding ? 'تحديث' : 'إضافة'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="بحث عن مبنى..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pr-10"
        />
      </div>

      {/* Buildings Grid */}
      {filteredBuildings.length === 0 ? (
        <Card className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] overflow-hidden">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Building2 className="h-16 w-16 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">لا توجد مباني</h3>
            <p className="text-muted-foreground text-center mb-4">
              {searchQuery ? 'لم يتم العثور على نتائج' : 'ابدأ بإضافة أول مبنى'}
            </p>
            {canEdit && !searchQuery && (
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="h-4 w-4 ml-2" />
                إضافة مبنى
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredBuildings.map((building) => (
            <BuildingCard
              key={building.id}
              building={building}
              onEdit={handleEdit}
              onDelete={handleDelete}
              canEdit={canEdit}
              isAdmin={isAdmin}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface BuildingCardProps {
  building: Building;
  onEdit: (building: Building) => void;
  onDelete: (id: string) => void;
  canEdit: boolean;
  isAdmin: boolean;
}

function BuildingCard({ building, onEdit, onDelete, canEdit, isAdmin }: BuildingCardProps) {
  const [unitStats, setUnitStats] = useState({ total: 0, rented: 0, vacant: 0 });

  useEffect(() => {
    const fetchUnitStats = async () => {
      const { data } = await supabase
        .from('units')
        .select('status')
        .eq('building_id', building.id);

      if (data) {
        setUnitStats({
          total: data.length,
          rented: data.filter(u => u.status === 'rented').length,
          vacant: data.filter(u => u.status === 'vacant').length,
        });
      }
    };

    fetchUnitStats();
  }, [building.id]);

  return (
    <Card className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] hover:shadow-[0_16px_40px_rgba(15,23,42,0.10)] hover:-translate-y-1 transition-all overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Building2 className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">{building.name}</CardTitle>
              {building.address && (
                <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                  <MapPin className="h-3 w-3" />
                  {building.address}
                </p>
              )}
            </div>
          </div>

          {canEdit && (
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" onClick={() => onEdit(building)}>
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
                        هل أنت متأكد من حذف هذا المبنى؟ سيتم حذف جميع الوحدات والعقود المرتبطة به.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>إلغاء</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => onDelete(building.id)}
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
        <div className="flex items-center gap-2 mb-4">
          <Badge variant="secondary" className="bg-secondary">
            <Home className="h-3 w-3 ml-1" />
            {unitStats.total} وحدة
          </Badge>
          <Badge variant="secondary" className="bg-success/10 text-success border-0">
            {unitStats.rented} مؤجرة
          </Badge>
          <Badge variant="secondary" className="bg-warning/10 text-warning border-0">
            {unitStats.vacant} شاغرة
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" className="flex-1" asChild>
            <Link to={`/units?building=${building.id}`}>عرض الوحدات</Link>
          </Button>
          <Button variant="outline" size="icon" asChild title="إضافة وحدة" className="shrink-0">
            <Link to={`/units?action=add&building=${building.id}`}>
              <Plus className="h-4 w-4 text-muted-foreground" />
            </Link>
          </Button>
          <Button variant="outline" size="icon" asChild title="عرض المستندات" className="shrink-0">
            <Link to={`/documents?type=building&id=${building.id}`}>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </Link>
          </Button>
          <Button variant="outline" size="icon" asChild title="رفع مستند" className="shrink-0">
            <Link to={`/documents?action=upload&type=building&id=${building.id}`}>
              <Upload className="h-4 w-4 text-muted-foreground" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
