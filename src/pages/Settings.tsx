import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSystemSettings } from "@/hooks/useSystemSettings";
import { formatDate } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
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
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Users, Shield, Plus, Trash2, Settings as SettingsIcon, Building2, ShieldCheck, Settings2, Mail, UserPlus, Edit, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import EmailSettings from "@/components/settings/EmailSettings";
import CompanySettings from "@/components/settings/CompanySettings";
import SecuritySettings from "@/components/settings/SecuritySettings";
import SystemSettings from "@/components/settings/SystemSettings";
import { ROLE_LABELS } from "@/types";

const ROLE_COLORS: Record<string, string> = {
  admin: "bg-red-500/20 text-red-700 dark:text-red-400",
  accountant: "bg-blue-500/20 text-blue-700 dark:text-blue-400",
  employee: "bg-green-500/20 text-green-700 dark:text-green-400",
};

export default function Settings() {
  const { toast } = useToast();
  const { isAdmin } = useAuth();
  const { date_format } = useSystemSettings();
  const queryClient = useQueryClient();
  const [isAddRoleDialogOpen, setIsAddRoleDialogOpen] = useState(false);
  const [isAddUserDialogOpen, setIsAddUserDialogOpen] = useState(false);
  const [isEditRoleDialogOpen, setIsEditRoleDialogOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<string>("");
  const [editingUserId, setEditingUserId] = useState<string>("");
  const [editingRoleId, setEditingRoleId] = useState<string>("");
  const [editingRole, setEditingRole] = useState<string>("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserPhone, setNewUserPhone] = useState("");
  const [newUserRole, setNewUserRole] = useState<string>("");
  const [isCreatingUser, setIsCreatingUser] = useState(false);

  // Fetch all profiles
  const { data: profiles = [], isLoading: profilesLoading } = useQuery({
    queryKey: ["profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Fetch all user roles
  const { data: userRoles = [], isLoading: rolesLoading } = useQuery({
    queryKey: ["user_roles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("*");
      if (error) throw error;
      return data;
    },
  });

  // Add role mutation
  const addRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: "admin" | "accountant" | "employee" }) => {
      const { error } = await supabase
        .from("user_roles")
        .insert([{ user_id: userId, role }]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user_roles"] });
      toast({ title: "تمت إضافة الصلاحية بنجاح" });
      setIsAddRoleDialogOpen(false);
      setSelectedUserId("");
      setSelectedRole("");
    },
    onError: (error: any) => {
      const msg = error.message?.includes("duplicate")
        ? "هذه الصلاحية موجودة مسبقاً لهذا المستخدم"
        : error.message;
      toast({ title: "حدث خطأ", description: msg, variant: "destructive" });
    },
  });

  // Update role mutation
  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, oldRoleId, newRole }: { userId: string; oldRoleId: string; newRole: "admin" | "accountant" | "employee" }) => {
      // Delete old role then insert new one
      const { error: deleteError } = await supabase
        .from("user_roles")
        .delete()
        .eq("id", oldRoleId);
      if (deleteError) throw deleteError;

      const { error: insertError } = await supabase
        .from("user_roles")
        .insert([{ user_id: userId, role: newRole }]);
      if (insertError) throw insertError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user_roles"] });
      toast({ title: "تم تغيير الصلاحية بنجاح" });
      setIsEditRoleDialogOpen(false);
      setEditingUserId("");
      setEditingRole("");
    },
    onError: (error: any) => {
      toast({ title: "حدث خطأ", description: error.message, variant: "destructive" });
    },
  });

  // Remove role mutation
  const removeRoleMutation = useMutation({
    mutationFn: async (roleId: string) => {
      const { error } = await supabase
        .from("user_roles")
        .delete()
        .eq("id", roleId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user_roles"] });
      toast({ title: "تم حذف الصلاحية بنجاح" });
    },
    onError: () => {
      toast({ title: "حدث خطأ", variant: "destructive" });
    },
  });

  const getUserRoles = (userId: string) => {
    return userRoles.filter((r: any) => r.user_id === userId);
  };

  const getUsersWithoutRoles = () => {
    return profiles.filter(
      (p: any) => !userRoles.some((r: any) => r.user_id === p.user_id)
    );
  };

  const handleAddRole = () => {
    if (!selectedUserId || !selectedRole) {
      toast({ title: "يرجى اختيار المستخدم والصلاحية", variant: "destructive" });
      return;
    }
    addRoleMutation.mutate({ userId: selectedUserId, role: selectedRole as "admin" | "accountant" | "employee" });
  };

  const handleCreateUser = async () => {
    if (!newUserEmail || !newUserPassword || !newUserName) {
      toast({ title: "يرجى ملء جميع الحقول المطلوبة", variant: "destructive" });
      return;
    }

    if (newUserPassword.length < 6) {
      toast({ title: "كلمة المرور يجب أن تكون 6 أحرف على الأقل", variant: "destructive" });
      return;
    }

    setIsCreatingUser(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await supabase.functions.invoke("create-user", {
        body: {
          email: newUserEmail,
          password: newUserPassword,
          fullName: newUserName,
          phone: newUserPhone || null,
          role: newUserRole || null,
        },
      });

      if (response.error) {
        throw new Error(response.error.message || "حدث خطأ في إنشاء المستخدم");
      }

      if (response.data?.error) {
        throw new Error(response.data.error);
      }

      queryClient.invalidateQueries({ queryKey: ["profiles"] });
      queryClient.invalidateQueries({ queryKey: ["user_roles"] });
      
      toast({ title: "تم إنشاء المستخدم بنجاح" });
      setIsAddUserDialogOpen(false);
      setNewUserEmail("");
      setNewUserPassword("");
      setNewUserName("");
      setNewUserPhone("");
      setNewUserRole("");
    } catch (error: any) {
      toast({
        title: "حدث خطأ",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsCreatingUser(false);
    }
  };

  const openEditRoleDialog = (userId: string, roleId: string, currentRole: string) => {
    setEditingUserId(userId);
    setEditingRoleId(roleId);
    setEditingRole(currentRole);
    setIsEditRoleDialogOpen(true);
  };

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <p className="text-muted-foreground">ليس لديك صلاحية الوصول لهذه الصفحة</p>
      </div>
    );
  }

  const usersManagementContent = (
    <div className="space-y-6">
      {/* Users awaiting activation */}
      {getUsersWithoutRoles().length > 0 && (
        <Card className="border-yellow-500/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-yellow-600">
              <Users className="h-5 w-5" />
              مستخدمين في انتظار التفعيل ({getUsersWithoutRoles().length})
            </CardTitle>
            <CardDescription>
              هؤلاء المستخدمين قاموا بالتسجيل ولكن لم يتم تفعيل صلاحياتهم بعد
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {getUsersWithoutRoles().map((profile: any) => (
                <div
                  key={profile.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted" dir="rtl"
                >
                  <div className="text-right">
                    <p className="font-medium">{profile.full_name}</p>
                    <p className="text-sm text-muted-foreground">{profile.phone || "لا يوجد هاتف"}</p>
                  </div>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button
                        size="sm"
                        onClick={() => setSelectedUserId(profile.user_id)}
                      >
                        <Plus className="h-4 w-4 ml-1" />
                        تفعيل
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>تفعيل المستخدم: {profile.full_name}</DialogTitle>
                        <DialogDescription>اختر صلاحية لتفعيل هذا المستخدم</DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label>اختر الصلاحية</Label>
                          <Select
                            value={selectedRole}
                            onValueChange={setSelectedRole}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="اختر الصلاحية" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="admin">مدير</SelectItem>
                              <SelectItem value="accountant">محاسب</SelectItem>
                              <SelectItem value="employee">موظف</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <Button
                          className="w-full"
                          onClick={() => {
                            if (selectedUserId) handleAddRole();
                          }}
                          disabled={!selectedRole || addRoleMutation.isPending}
                        >
                          {addRoleMutation.isPending ? (
                            <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                          ) : null}
                          تفعيل المستخدم
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* All users */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              إدارة المستخدمين والصلاحيات
            </CardTitle>
            <CardDescription>عرض وإدارة المستخدمين وصلاحياتهم</CardDescription>
          </div>
          <div className="flex gap-2">
            {/* Add New User Dialog */}
            <Dialog open={isAddUserDialogOpen} onOpenChange={(open) => {
              setIsAddUserDialogOpen(open);
              if (!open) {
                setNewUserEmail("");
                setNewUserPassword("");
                setNewUserName("");
                setNewUserPhone("");
                setNewUserRole("");
              }
            }}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <UserPlus className="h-4 w-4 ml-2" />
                  مستخدم جديد
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>إضافة مستخدم جديد</DialogTitle>
                  <DialogDescription>سيتم إنشاء حساب جديد وتفعيله مباشرة</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="newUserName">الاسم الكامل *</Label>
                    <Input
                      id="newUserName"
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      placeholder="أدخل اسم المستخدم"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="newUserEmail">البريد الإلكتروني *</Label>
                    <Input
                      id="newUserEmail"
                      type="email"
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      placeholder="example@domain.com"
                      dir="ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="newUserPassword">كلمة المرور *</Label>
                    <Input
                      id="newUserPassword"
                      type="password"
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      placeholder="6 أحرف على الأقل"
                      dir="ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="newUserPhone">رقم الهاتف</Label>
                    <Input
                      id="newUserPhone"
                      type="tel"
                      value={newUserPhone}
                      onChange={(e) => setNewUserPhone(e.target.value)}
                      placeholder="اختياري"
                      dir="ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>الصلاحية *</Label>
                    <Select
                      value={newUserRole}
                      onValueChange={setNewUserRole}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر الصلاحية" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">مدير</SelectItem>
                        <SelectItem value="accountant">محاسب</SelectItem>
                        <SelectItem value="employee">موظف</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <DialogFooter>
                    <Button
                      className="w-full"
                      onClick={handleCreateUser}
                      disabled={isCreatingUser || !newUserEmail || !newUserPassword || !newUserName}
                    >
                      {isCreatingUser ? (
                        <>
                          <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                          جاري الإنشاء...
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-4 w-4 ml-2" />
                          إنشاء المستخدم
                        </>
                      )}
                    </Button>
                  </DialogFooter>
                </div>
              </DialogContent>
            </Dialog>

            {/* Add Role Dialog */}
            <Dialog open={isAddRoleDialogOpen} onOpenChange={setIsAddRoleDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 ml-2" />
                  إضافة صلاحية
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>إضافة صلاحية جديدة</DialogTitle>
                  <DialogDescription>اختر المستخدم والصلاحية المراد إضافتها</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>المستخدم</Label>
                    <Select
                      value={selectedUserId}
                      onValueChange={setSelectedUserId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر المستخدم" />
                      </SelectTrigger>
                      <SelectContent>
                        {profiles.map((profile: any) => (
                          <SelectItem key={profile.id} value={profile.user_id}>
                            {profile.full_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>الصلاحية</Label>
                    <Select
                      value={selectedRole}
                      onValueChange={setSelectedRole}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر الصلاحية" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">مدير</SelectItem>
                        <SelectItem value="accountant">محاسب</SelectItem>
                        <SelectItem value="employee">موظف</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    className="w-full"
                    onClick={handleAddRole}
                    disabled={!selectedUserId || !selectedRole || addRoleMutation.isPending}
                  >
                    {addRoleMutation.isPending ? (
                      <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                    ) : null}
                    إضافة
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">المستخدم</TableHead>
                <TableHead className="text-right">البريد الإلكتروني</TableHead>
                <TableHead className="text-right">الهاتف</TableHead>
                <TableHead className="text-right">الصلاحية</TableHead>
                <TableHead className="text-right">تاريخ التسجيل</TableHead>
                <TableHead className="text-right">الإجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {profilesLoading || rolesLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : profiles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    لا يوجد مستخدمين
                  </TableCell>
                </TableRow>
              ) : (
                profiles.map((profile: any) => {
                  const roles = getUserRoles(profile.user_id);
                  return (
                    <TableRow key={profile.id}>
                      <TableCell className="font-medium">{profile.full_name}</TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground" dir="ltr">
                        {profile.email || "-"}
                      </TableCell>
                      <TableCell className="text-right" dir="ltr">{profile.phone || "-"}</TableCell>
                      <TableCell>
                        <div className="flex gap-1 flex-wrap">
                          {roles.length === 0 ? (
                            <Badge variant="outline" className="text-muted-foreground">
                              بدون صلاحية
                            </Badge>
                          ) : (
                            roles.map((role: any) => (
                              <Badge
                                key={role.id}
                                className={ROLE_COLORS[role.role]}
                              >
                                {ROLE_LABELS[role.role]}
                              </Badge>
                            ))
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {formatDate(profile.created_at, date_format)}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {/* Edit role button — always edit the primary (first) role */}
                          {roles.length > 0 && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditRoleDialog(
                                profile.user_id,
                                roles[0].id,
                                roles[0].role
                              )}
                              title="تعديل الصلاحية"
                            >
                              <Edit className="h-4 w-4 text-muted-foreground" />
                            </Button>
                          )}
                          {/* Delete role buttons with confirmation */}
                          {roles.map((role: any) => (
                            <AlertDialog key={role.id}>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title={`حذف صلاحية ${ROLE_LABELS[role.role]}`}
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>تأكيد حذف الصلاحية</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    هل أنت متأكد من حذف صلاحية "{ROLE_LABELS[role.role]}" من المستخدم "{profile.full_name}"؟
                                    لن يتمكن المستخدم من الوصول للنظام بدون صلاحية.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>إلغاء</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => removeRoleMutation.mutate(role.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    حذف الصلاحية
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Edit Role Dialog */}
      <Dialog open={isEditRoleDialogOpen} onOpenChange={setIsEditRoleDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>تعديل الصلاحية</DialogTitle>
            <DialogDescription>اختر الصلاحية الجديدة للمستخدم</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>الصلاحية الجديدة</Label>
              <Select
                value={editingRole}
                onValueChange={setEditingRole}
              >
                <SelectTrigger>
                  <SelectValue placeholder="اختر الصلاحية" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">مدير</SelectItem>
                  <SelectItem value="accountant">محاسب</SelectItem>
                  <SelectItem value="employee">موظف</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              className="w-full"
              onClick={() => {
                if (editingRoleId && editingRole) {
                  updateRoleMutation.mutate({
                    userId: editingUserId,
                    oldRoleId: editingRoleId,
                    newRole: editingRole as "admin" | "accountant" | "employee",
                  });
                }
              }}
              disabled={!editingRole || updateRoleMutation.isPending}
            >
              {updateRoleMutation.isPending ? (
                <Loader2 className="h-4 w-4 ml-2 animate-spin" />
              ) : null}
              حفظ التغييرات
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

  return (
    <div className="space-y-6" dir="rtl" style={{ fontFamily: "'Tajawal', sans-serif" }}>
      <div className="flex items-center justify-start">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <SettingsIcon className="h-8 w-8" />
            الإعدادات
          </h1>
          <p className="text-muted-foreground mt-1">إدارة إعدادات النظام والشركة والمستخدمين</p>
        </div>
      </div>

      <Tabs defaultValue="company" className="w-full" dir="rtl">
        <TabsList className="grid w-full grid-cols-5 mb-6">
          <TabsTrigger value="company" className="flex items-center flex-row-reverse gap-2">
            <Building2 className="h-4 w-4" />
            <span className="hidden sm:inline">بيانات الشركة</span>
          </TabsTrigger>
          <TabsTrigger value="users" className="flex items-center flex-row-reverse gap-2">
            <Users className="h-4 w-4" />
            <span className="hidden sm:inline">المستخدمين</span>
          </TabsTrigger>
          <TabsTrigger value="email" className="flex items-center flex-row-reverse gap-2">
            <Mail className="h-4 w-4" />
            <span className="hidden sm:inline">البريد</span>
          </TabsTrigger>
          <TabsTrigger value="security" className="flex items-center flex-row-reverse gap-2">
            <ShieldCheck className="h-4 w-4" />
            <span className="hidden sm:inline">الأمان</span>
          </TabsTrigger>
          <TabsTrigger value="system" className="flex items-center flex-row-reverse gap-2">
            <Settings2 className="h-4 w-4" />
            <span className="hidden sm:inline">النظام</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="company" className="mt-0">
          <CompanySettings />
        </TabsContent>

        <TabsContent value="users" className="mt-0">
          {usersManagementContent}
        </TabsContent>

        <TabsContent value="email" className="mt-0">
          <EmailSettings />
        </TabsContent>

        <TabsContent value="security" className="mt-0">
          <SecuritySettings />
        </TabsContent>

        <TabsContent value="system" className="mt-0">
          <SystemSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
}
