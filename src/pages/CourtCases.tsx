import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSystemSettings } from "@/hooks/useSystemSettings";
import { formatCurrency } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Plus, Pencil, Trash2, Scale, FileText, AlertTriangle } from "lucide-react";
import { format } from "date-fns";
import { ar } from "date-fns/locale";

const CASE_STATUS_LABELS: Record<string, string> = {
  open: "مفتوحة",
  in_progress: "قيد المتابعة",
  closed: "مغلقة",
  won: "مكسوبة",
  lost: "خاسرة",
};

const CASE_STATUS_COLORS: Record<string, string> = {
  open: "bg-yellow-500/20 text-yellow-700 dark:text-yellow-400",
  in_progress: "bg-blue-500/20 text-blue-700 dark:text-blue-400",
  closed: "bg-gray-500/20 text-gray-700 dark:text-gray-400",
  won: "bg-green-500/20 text-green-700 dark:text-green-400",
  lost: "bg-red-500/20 text-red-700 dark:text-red-400",
};

export default function CourtCases() {
  const { toast } = useToast();
  const { canEdit, isAdmin } = useAuth();
  const { currency } = useSystemSettings();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCase, setEditingCase] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [formData, setFormData] = useState({
    defendant_name: "",
    id_number: "",
    building_id: "",
    unit_id: "",
    case_date: "",
    execution_file_number: "",
    claimed_rent_amount: "",
    claimed_maintenance_amount: "",
    status: "open" as string,
    legal_action: "",
    notes: "",
  });

  // Fetch court cases
  const { data: cases = [], isLoading } = useQuery({
    queryKey: ["court_cases"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("court_cases")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Fetch buildings for dropdown
  const { data: buildings = [] } = useQuery({
    queryKey: ["buildings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("buildings").select("id, name");
      if (error) throw error;
      return data;
    },
  });

  // Fetch units for dropdown
  const { data: units = [] } = useQuery({
    queryKey: ["units"],
    queryFn: async () => {
      const { data, error } = await supabase.from("units").select("id, unit_number, building_id");
      if (error) throw error;
      return data;
    },
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const { error } = await supabase.from("court_cases").insert([data]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["court_cases"] });
      toast({ title: "تمت إضافة القضية بنجاح" });
      resetForm();
    },
    onError: () => {
      toast({ title: "حدث خطأ", variant: "destructive" });
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const { error } = await supabase.from("court_cases").update(data).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["court_cases"] });
      toast({ title: "تم تحديث القضية بنجاح" });
      resetForm();
    },
    onError: () => {
      toast({ title: "حدث خطأ", variant: "destructive" });
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("court_cases").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["court_cases"] });
      toast({ title: "تم حذف القضية بنجاح" });
    },
    onError: () => {
      toast({ title: "حدث خطأ", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      defendant_name: "",
      id_number: "",
      building_id: "",
      unit_id: "",
      case_date: "",
      execution_file_number: "",
      claimed_rent_amount: "",
      claimed_maintenance_amount: "",
      status: "open",
      legal_action: "",
      notes: "",
    });
    setEditingCase(null);
    setIsDialogOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const submitData = {
      ...formData,
      building_id: formData.building_id || null,
      unit_id: formData.unit_id || null,
      case_date: formData.case_date || null,
      claimed_rent_amount: formData.claimed_rent_amount ? parseFloat(formData.claimed_rent_amount) : 0,
      claimed_maintenance_amount: formData.claimed_maintenance_amount ? parseFloat(formData.claimed_maintenance_amount) : 0,
    };

    if (editingCase) {
      updateMutation.mutate({ id: editingCase.id, data: submitData });
    } else {
      createMutation.mutate(submitData);
    }
  };

  const handleEdit = (courtCase: any) => {
    setEditingCase(courtCase);
    setFormData({
      defendant_name: courtCase.defendant_name || "",
      id_number: courtCase.id_number || "",
      building_id: courtCase.building_id || "",
      unit_id: courtCase.unit_id || "",
      case_date: courtCase.case_date || "",
      execution_file_number: courtCase.execution_file_number || "",
      claimed_rent_amount: courtCase.claimed_rent_amount?.toString() || "",
      claimed_maintenance_amount: courtCase.claimed_maintenance_amount?.toString() || "",
      status: courtCase.status || "open",
      legal_action: courtCase.legal_action || "",
      notes: courtCase.notes || "",
    });
    setIsDialogOpen(true);
  };

  const filteredCases = cases.filter((c: any) => 
    statusFilter === "all" || c.status === statusFilter
  );

  const getBuildingName = (buildingId: string) => {
    const building = buildings.find((b: any) => b.id === buildingId);
    return building?.name || "-";
  };

  const getUnitNumber = (unitId: string) => {
    const unit = units.find((u: any) => u.id === unitId);
    return unit?.unit_number || "-";
  };

  // Stats
  const openCases = cases.filter((c: any) => c.status === "open").length;
  const inProgressCases = cases.filter((c: any) => c.status === "in_progress").length;
  const totalClaimedAmount = cases.reduce((sum: number, c: any) => 
    sum + (parseFloat(c.claimed_rent_amount) || 0) + (parseFloat(c.claimed_maintenance_amount) || 0), 0
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">القضايا القانونية</h1>
          <p className="text-muted-foreground">إدارة ومتابعة القضايا القانونية</p>
        </div>
        {canEdit && (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => resetForm()}>
                <Plus className="h-4 w-4 ml-2" />
                إضافة قضية
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingCase ? "تعديل القضية" : "إضافة قضية جديدة"}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>اسم المدعى عليه *</Label>
                    <Input
                      value={formData.defendant_name}
                      onChange={(e) => setFormData({ ...formData, defendant_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>رقم الهوية</Label>
                    <Input
                      value={formData.id_number}
                      onChange={(e) => setFormData({ ...formData, id_number: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>المبنى</Label>
                    <Select
                      value={formData.building_id}
                      onValueChange={(value) => setFormData({ ...formData, building_id: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر المبنى" />
                      </SelectTrigger>
                      <SelectContent>
                        {buildings.map((building: any) => (
                          <SelectItem key={building.id} value={building.id}>
                            {building.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>الوحدة</Label>
                    <Select
                      value={formData.unit_id}
                      onValueChange={(value) => setFormData({ ...formData, unit_id: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر الوحدة" />
                      </SelectTrigger>
                      <SelectContent>
                        {units
                          .filter((u: any) => !formData.building_id || u.building_id === formData.building_id)
                          .map((unit: any) => (
                            <SelectItem key={unit.id} value={unit.id}>
                              {unit.unit_number}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>تاريخ القضية</Label>
                    <Input
                      type="date"
                      value={formData.case_date}
                      onChange={(e) => setFormData({ ...formData, case_date: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>رقم ملف التنفيذ</Label>
                    <Input
                      value={formData.execution_file_number}
                      onChange={(e) => setFormData({ ...formData, execution_file_number: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>مبلغ الإيجار المطالب به</Label>
                    <Input
                      type="number"
                      value={formData.claimed_rent_amount}
                      onChange={(e) => setFormData({ ...formData, claimed_rent_amount: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>مبلغ الصيانة المطالب به</Label>
                    <Input
                      type="number"
                      value={formData.claimed_maintenance_amount}
                      onChange={(e) => setFormData({ ...formData, claimed_maintenance_amount: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>حالة القضية</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(CASE_STATUS_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>الإجراء القانوني</Label>
                  <Input
                    value={formData.legal_action}
                    onChange={(e) => setFormData({ ...formData, legal_action: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label>ملاحظات</Label>
                  <Textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                  />
                </div>

                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={resetForm}>
                    إلغاء
                  </Button>
                  <Button type="submit">
                    {editingCase ? "تحديث" : "إضافة"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">القضايا المفتوحة</p>
            <p className="text-lg font-bold truncate text-slate-800">{openCases}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
            <FileText className="h-5 w-5 text-blue-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">قيد المتابعة</p>
            <p className="text-lg font-bold truncate text-slate-800">{inProgressCases}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center shrink-0">
            <Scale className="h-5 w-5 text-indigo-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">إجمالي المطالبات</p>
            <p className="text-lg font-bold truncate text-slate-800">{formatCurrency(totalClaimedAmount, currency)}</p>
          </div>
        </div>
      </div>

      {/* Filter */}
      <div className="flex gap-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="فلترة حسب الحالة" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">جميع الحالات</SelectItem>
            {Object.entries(CASE_STATUS_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] overflow-hidden">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Scale className="h-5 w-5 text-indigo-600" /> قائمة القضايا
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
            <TableHeader>
              <TableRow>
                <TableHead>المدعى عليه</TableHead>
                <TableHead>المبنى</TableHead>
                <TableHead>الوحدة</TableHead>
                <TableHead>تاريخ القضية</TableHead>
                <TableHead>المبلغ المطالب</TableHead>
                <TableHead>الحالة</TableHead>
                <TableHead>الإجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    جاري التحميل...
                  </TableCell>
                </TableRow>
              ) : filteredCases.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    لا توجد قضايا
                  </TableCell>
                </TableRow>
              ) : (
                filteredCases.map((courtCase: any) => (
                  <TableRow key={courtCase.id}>
                    <TableCell className="font-medium">{courtCase.defendant_name}</TableCell>
                    <TableCell>{getBuildingName(courtCase.building_id)}</TableCell>
                    <TableCell>{getUnitNumber(courtCase.unit_id)}</TableCell>
                    <TableCell>
                      {courtCase.case_date
                        ? format(new Date(courtCase.case_date), "yyyy/MM/dd", { locale: ar })
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {formatCurrency(
                        (parseFloat(courtCase.claimed_rent_amount) || 0) +
                        (parseFloat(courtCase.claimed_maintenance_amount) || 0),
                        currency
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge className={CASE_STATUS_COLORS[courtCase.status]}>
                        {CASE_STATUS_LABELS[courtCase.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(courtCase)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteMutation.mutate(courtCase.id)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
