import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { 
  FileText, 
  Upload, 
  Download, 
  Trash2, 
  Loader2, 
  FolderOpen,
  Building2,
  Users,
  FileCheck,
  Filter,
  Home,
  CreditCard,
  Search,
  Edit2,
  Eye
} from 'lucide-react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

export default function Documents() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [isUploadOpen, setIsUploadOpen] = useState(searchParams.get('action') === 'upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documentName, setDocumentName] = useState('');
  const [relationType, setRelationType] = useState<string>(searchParams.get('type') || '');
  const [relationId, setRelationId] = useState<string>(searchParams.get('id') || '');
  const [isUploading, setIsUploading] = useState(false);
  const [filterRelation, setFilterRelation] = useState<string>(searchParams.get('type') || 'all');
  const [filterSpecificId, setFilterSpecificId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<any>(null);
  const [editDocName, setEditDocName] = useState('');

  // Fetch documents
  const { data: documents, isLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('documents')
        .select('*, buildings(name), tenants(full_name), contracts(id), units(unit_number), payments(amount)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Fetch buildings for relation
  const { data: buildings } = useQuery({
    queryKey: ['buildings'],
    queryFn: async () => {
      const { data, error } = await supabase.from('buildings').select('id, name');
      if (error) throw error;
      return data;
    },
  });

  // Fetch tenants for relation
  const { data: tenants } = useQuery({
    queryKey: ['tenants'],
    queryFn: async () => {
      const { data, error } = await supabase.from('tenants').select('id, full_name');
      if (error) throw error;
      return data;
    },
  });

  // Fetch contracts for relation
  const { data: contracts } = useQuery({
    queryKey: ['contracts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contracts')
        .select('id, tenants(full_name), units(unit_number)');
      if (error) throw error;
      return data;
    },
  });

  // Fetch units for relation
  const { data: units } = useQuery({
    queryKey: ['units'],
    queryFn: async () => {
      const { data, error } = await supabase.from('units').select('id, unit_number, buildings(name)');
      if (error) throw error;
      return data;
    },
  });

  // Fetch payments for relation
  const { data: payments } = useQuery({
    queryKey: ['payments'],
    queryFn: async () => {
      const { data, error } = await supabase.from('payments').select('id, amount, contracts(tenants(full_name))');
      if (error) throw error;
      return data;
    },
  });

  // Upload document mutation
  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error('No file selected');
      
      setIsUploading(true);
      
      // Upload file to storage
      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `uploads/${fileName}`;
      
      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, selectedFile);
      
      if (uploadError) throw uploadError;
      
      // Create document record
      const { error: insertError } = await supabase.from('documents').insert({
        name: documentName || selectedFile.name,
        file_path: filePath,
        file_type: selectedFile.type,
        file_size: selectedFile.size,
        building_id: relationType === 'building' ? relationId : null,
        tenant_id: relationType === 'tenant' ? relationId : null,
        contract_id: relationType === 'contract' ? relationId : null,
        unit_id: relationType === 'unit' ? relationId : null,
        payment_id: relationType === 'payment' ? relationId : null,
      });
      
      if (insertError) throw insertError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      toast({ title: 'تم رفع المستند بنجاح' });
      setIsUploadOpen(false);
      resetForm();
    },
    onError: (error) => {
      toast({ title: 'خطأ في رفع المستند', description: error.message, variant: 'destructive' });
    },
    onSettled: () => {
      setIsUploading(false);
    },
  });

  // Delete document mutation
  const deleteMutation = useMutation({
    mutationFn: async (doc: { id: string; file_path: string }) => {
      // Delete from storage
      await supabase.storage.from('documents').remove([doc.file_path]);
      
      // Delete record
      const { error } = await supabase.from('documents').delete().eq('id', doc.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      toast({ title: 'تم حذف المستند' });
    },
    onError: (error) => {
      toast({ title: 'خطأ في حذف المستند', description: error.message, variant: 'destructive' });
    },
  });

  // Edit document mutation
  const editMutation = useMutation({
    mutationFn: async (docData: { id: string, name: string, relationType: string, relationId: string }) => {
      const { error } = await supabase.from('documents').update({
        name: docData.name,
        building_id: docData.relationType === 'building' ? docData.relationId : null,
        tenant_id: docData.relationType === 'tenant' ? docData.relationId : null,
        contract_id: docData.relationType === 'contract' ? docData.relationId : null,
        unit_id: docData.relationType === 'unit' ? docData.relationId : null,
        payment_id: docData.relationType === 'payment' ? docData.relationId : null,
      }).eq('id', docData.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      toast({ title: 'تم تحديث المستند بنجاح' });
      setIsEditDialogOpen(false);
      setEditingDoc(null);
    },
    onError: (error) => {
      toast({ title: 'خطأ في التحديث', description: error.message, variant: 'destructive' });
    }
  });

  const handleEditClick = (doc: any) => {
    setEditingDoc(doc);
    setEditDocName(doc.name);
    
    let rType = 'none';
    let rId = '';
    if (doc.building_id) { rType = 'building'; rId = doc.building_id; }
    else if (doc.tenant_id) { rType = 'tenant'; rId = doc.tenant_id; }
    else if (doc.contract_id) { rType = 'contract'; rId = doc.contract_id; }
    else if (doc.unit_id) { rType = 'unit'; rId = doc.unit_id; }
    else if (doc.payment_id) { rType = 'payment'; rId = doc.payment_id; }

    setRelationType(rType);
    setRelationId(rId);
    setIsEditDialogOpen(true);
  };

  const resetForm = () => {
    setSelectedFile(null);
    setDocumentName('');
    setRelationType('');
    setRelationId('');
  };

  const handleDownload = async (filePath: string, fileName: string) => {
    const { data, error } = await supabase.storage
      .from('documents')
      .download(filePath);
    
    if (error) {
      toast({ title: 'خطأ في تحميل الملف', variant: 'destructive' });
      return;
    }
    
    const url = URL.createObjectURL(data);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePreview = async (filePath: string) => {
    const { data, error } = await supabase.storage
      .from('documents')
      .createSignedUrl(filePath, 60);
    
    if (error || !data) {
      toast({ title: 'خطأ في معاينة الملف', variant: 'destructive' });
      return;
    }
    
    window.open(data.signedUrl, '_blank');
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return '-';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getOptionsForType = (type: string) => {
    switch (type) {
      case 'building':
        return buildings?.map((b) => ({ id: b.id, label: b.name })) || [];
      case 'tenant':
        return tenants?.map((t) => ({ id: t.id, label: t.full_name })) || [];
      case 'contract':
        return contracts?.map((c) => ({ 
          id: c.id, 
          label: `عقد: ${c.tenants?.full_name} - ${c.units?.unit_number}` 
        })) || [];
      case 'unit':
        return units?.map((u) => ({ id: u.id, label: `وحدة ${u.unit_number} - ${u.buildings?.name}` })) || [];
      case 'payment':
        return payments?.map((p) => ({ id: p.id, label: `دفعة ${p.amount} - ${p.contracts?.tenants?.full_name}` })) || [];
      default:
        return [];
    }
  };

  const filteredDocuments = documents?.filter((doc) => {
    // Determine base filter relation match
    let relationMatch = false;
    if (filterRelation === 'all') relationMatch = true;
    else if (filterRelation === 'building') relationMatch = !!doc.building_id;
    else if (filterRelation === 'tenant') relationMatch = !!doc.tenant_id;
    else if (filterRelation === 'contract') relationMatch = !!doc.contract_id;
    else if (filterRelation === 'unit') relationMatch = !!doc.unit_id;
    else if (filterRelation === 'payment') relationMatch = !!doc.payment_id;
    else if (filterRelation === 'unrelated') relationMatch = !doc.building_id && !doc.tenant_id && !doc.contract_id && !doc.unit_id && !doc.payment_id;

    // Check specific ID if provided in search params or specific filter
    let specificIdMatch = true;
    const filterId = searchParams.get('id');
    const targetId = filterSpecificId !== 'all' ? filterSpecificId : filterId;
    if (targetId && relationMatch && filterRelation !== 'all' && filterRelation !== 'unrelated') {
      if (filterRelation === 'building') specificIdMatch = doc.building_id === targetId;
      else if (filterRelation === 'tenant') specificIdMatch = doc.tenant_id === targetId;
      else if (filterRelation === 'contract') specificIdMatch = doc.contract_id === targetId;
      else if (filterRelation === 'unit') specificIdMatch = doc.unit_id === targetId;
      else if (filterRelation === 'payment') specificIdMatch = doc.payment_id === targetId;
    }

    // Search query match
    let searchMatch = true;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      searchMatch = 
        (doc.name && doc.name.toLowerCase().includes(q)) ||
        (doc.file_type && doc.file_type.toLowerCase().includes(q)) ||
        (doc.buildings?.name && doc.buildings.name.toLowerCase().includes(q)) ||
        (doc.tenants?.full_name && doc.tenants.full_name.toLowerCase().includes(q));
    }

    return relationMatch && specificIdMatch && searchMatch;
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">المستندات</h1>
          <p className="text-muted-foreground">إدارة مستندات المباني والمستأجرين والعقود</p>
        </div>
        <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
          <DialogTrigger asChild>
            <Button>
              <Upload className="h-4 w-4 ml-2" />
              رفع مستند
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>رفع مستند جديد</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>الملف</Label>
                <Input
                  type="file"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="cursor-pointer"
                />
              </div>
              
              <div className="space-y-2">
                <Label>اسم المستند (اختياري)</Label>
                <Input
                  value={documentName}
                  onChange={(e) => setDocumentName(e.target.value)}
                  placeholder="اترك فارغاً لاستخدام اسم الملف"
                />
              </div>
              
              <div className="space-y-2">
                <Label>ربط بـ (اختياري)</Label>
                <Select value={relationType} onValueChange={(v) => { setRelationType(v); setRelationId(''); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="اختر نوع الربط" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">بدون ربط</SelectItem>
                    <SelectItem value="building">مبنى</SelectItem>
                    <SelectItem value="unit">وحدة</SelectItem>
                    <SelectItem value="tenant">مستأجر</SelectItem>
                    <SelectItem value="contract">عقد</SelectItem>
                    <SelectItem value="payment">دفعة</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              {relationType && relationType !== 'none' && (
                <div className="space-y-2">
                  <Label>اختر {relationType === 'building' ? 'المبنى' : relationType === 'tenant' ? 'المستأجر' : relationType === 'contract' ? 'العقد' : relationType === 'unit' ? 'الوحدة' : 'الدفعة'}</Label>
                  <Select value={relationId} onValueChange={setRelationId}>
                    <SelectTrigger>
                      <SelectValue placeholder="اختر..." />
                    </SelectTrigger>
                    <SelectContent>
                      {getOptionsForType(relationType).map((opt) => (
                        <SelectItem key={opt.id} value={opt.id}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              
              <Button 
                onClick={() => uploadMutation.mutate()} 
                disabled={!selectedFile || isUploading}
                className="w-full"
              >
                {isUploading ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <Upload className="h-4 w-4 ml-2" />}
                رفع المستند
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
            <FolderOpen className="h-5 w-5 text-blue-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">إجمالي المستندات</p>
            <p className="text-lg font-bold truncate text-slate-800">{documents?.length || 0}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center shrink-0">
            <Building2 className="h-5 w-5 text-indigo-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">مستندات المباني</p>
            <p className="text-lg font-bold truncate text-slate-800">{documents?.filter((d) => d.building_id).length || 0}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center shrink-0">
            <Users className="h-5 w-5 text-orange-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">مستندات المستأجرين</p>
            <p className="text-lg font-bold truncate text-slate-800">{documents?.filter((d) => d.tenant_id).length || 0}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center shrink-0">
            <FileCheck className="h-5 w-5 text-green-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-0.5">مستندات العقود</p>
            <p className="text-lg font-bold truncate text-slate-800">{documents?.filter((d) => d.contract_id).length || 0}</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="relative flex-1 w-full max-w-md">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="بحث عن مستند (الاسم، النوع، المستأجر...)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pr-10"
          />
        </div>
        <div className="flex gap-4">
          <Select value={filterRelation} onValueChange={(v) => { setFilterRelation(v); setFilterSpecificId('all'); }}>
            <SelectTrigger className="w-[180px]">
              <Filter className="h-4 w-4 ml-2" />
              <SelectValue placeholder="فلتر الارتباط" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">جميع المستندات</SelectItem>
              <SelectItem value="building">مبنى</SelectItem>
              <SelectItem value="unit">وحدة</SelectItem>
              <SelectItem value="tenant">مستأجر</SelectItem>
              <SelectItem value="contract">عقد</SelectItem>
              <SelectItem value="payment">دفعة</SelectItem>
              <SelectItem value="unrelated">غير مرتبط</SelectItem>
            </SelectContent>
          </Select>
          
          {filterRelation !== 'all' && filterRelation !== 'unrelated' && (
            <Select value={filterSpecificId} onValueChange={setFilterSpecificId}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="اختر..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">الكل</SelectItem>
                {getOptionsForType(filterRelation).map((opt) => (
                  <SelectItem key={opt.id} value={opt.id}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Documents Table */}
      <Card className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] overflow-hidden">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-600" /> قائمة المستندات
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {filteredDocuments?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>لا توجد مستندات</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>اسم المستند</TableHead>
                  <TableHead>النوع</TableHead>
                  <TableHead>الحجم</TableHead>
                  <TableHead>مرتبط بـ</TableHead>
                  <TableHead>تاريخ الرفع</TableHead>
                  <TableHead>الإجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDocuments?.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        {doc.name}
                      </div>
                    </TableCell>
                    <TableCell>{doc.file_type || '-'}</TableCell>
                    <TableCell>{formatFileSize(doc.file_size)}</TableCell>
                    <TableCell>
                      {doc.buildings?.name && <span className="text-primary">{doc.buildings.name}</span>}
                      {doc.tenants?.full_name && <span className="text-primary">{doc.tenants.full_name}</span>}
                      {doc.contracts?.id && <span className="text-primary">عقد</span>}
                      {doc.units?.unit_number && <span className="text-primary">وحدة {doc.units.unit_number}</span>}
                      {doc.payments?.amount && <span className="text-primary">دفعة</span>}
                      {!doc.building_id && !doc.tenant_id && !doc.contract_id && !doc.unit_id && !doc.payment_id && '-'}
                    </TableCell>
                    <TableCell>
                      {format(new Date(doc.created_at), 'dd MMM yyyy', { locale: ar })}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEditClick(doc)}
                            title="تعديل بيانات المستند"
                          >
                            <Edit2 className="h-4 w-4 text-primary" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handlePreview(doc.file_path)}
                          title="معاينة"
                        >
                          <Eye className="h-4 w-4 text-info" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDownload(doc.file_path, doc.name)}
                          title="تحميل"
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteMutation.mutate({ id: doc.id, file_path: doc.file_path })}
                            title="حذف"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Document Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>تعديل بيانات المستند</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>اسم المستند</Label>
              <Input
                value={editDocName}
                onChange={(e) => setEditDocName(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label>تعديل الربط بـ</Label>
              <Select value={relationType} onValueChange={(v) => { setRelationType(v); setRelationId(''); }}>
                <SelectTrigger>
                  <SelectValue placeholder="اختر نوع الربط" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">بدون ربط</SelectItem>
                  <SelectItem value="building">مبنى</SelectItem>
                  <SelectItem value="unit">وحدة</SelectItem>
                  <SelectItem value="tenant">مستأجر</SelectItem>
                  <SelectItem value="contract">عقد</SelectItem>
                  <SelectItem value="payment">دفعة</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {relationType && relationType !== 'none' && (
              <div className="space-y-2">
                <Label>اختر {relationType === 'building' ? 'المبنى' : relationType === 'tenant' ? 'المستأجر' : relationType === 'contract' ? 'العقد' : relationType === 'unit' ? 'الوحدة' : 'الدفعة'}</Label>
                <Select value={relationId} onValueChange={setRelationId}>
                  <SelectTrigger>
                    <SelectValue placeholder="اختر..." />
                  </SelectTrigger>
                  <SelectContent>
                    {getOptionsForType(relationType).map((opt) => (
                      <SelectItem key={opt.id} value={opt.id}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            
            <Button 
              onClick={() => {
                if (editingDoc) {
                  editMutation.mutate({
                    id: editingDoc.id,
                    name: editDocName,
                    relationType,
                    relationId
                  });
                }
              }} 
              disabled={editMutation.isPending}
              className="w-full"
            >
              {editMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <Edit2 className="h-4 w-4 ml-2" />}
              حفظ التعديلات
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
