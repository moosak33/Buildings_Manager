import { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSystemSettings } from '@/hooks/useSystemSettings';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Building2, Home, Users, FileText, CreditCard, Bell,
  AlertTriangle, TrendingUp, ArrowLeft, Loader2,
  Plus, Zap, PieChart, CalendarDays,
} from 'lucide-react';
import { PieChart as RechartsPie, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import type { Building, Alert } from '@/types';
import { ALERT_TYPE_LABELS } from '@/types';
import { ContractsGanttChart } from '@/components/dashboard/ContractsGanttChart';

interface DashboardStats {
  totalBuildings: number;
  totalUnits: number;
  rentedUnits: number;
  vacantUnits: number;
  maintenanceUnits: number;
  totalTenants: number;
  activeContracts: number;
  expiredContracts: number;
  overduePayments: number;
  monthlyIncome: number;
  totalPaid: number;
  totalPending: number;
  totalOverdue: number;
}

interface RecentContract {
  id: string;
  start_date: string;
  end_date: string;
  monthly_rent: number;
  is_active: boolean;
  tenant: { full_name: string };
  unit: { unit_number: string; building: { name: string } };
}

export default function Dashboard() {
  const { profile } = useAuth();
  const { currency, date_format } = useSystemSettings();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [recentContracts, setRecentContracts] = useState<RecentContract[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => { fetchDashboardData(); }, []);

  const fetchDashboardData = async () => {
    try {
      const [buildingsData, unitsData, tenantsCount, activeContractsCount, expiredCount, overdueCount, paymentsData, alertsData, recentContractsData] = await Promise.all([
        supabase.from('buildings').select('*').order('name', { ascending: true }),
        supabase.from('units').select('status'),
        supabase.from('tenants').select('*', { count: 'exact', head: true }),
        supabase.from('contracts').select('*', { count: 'exact', head: true }).eq('is_active', true),
        supabase.from('contracts').select('*', { count: 'exact', head: true }).lt('end_date', new Date().toISOString().split('T')[0]),
        supabase.from('payments').select('*', { count: 'exact', head: true }).eq('status', 'overdue'),
        supabase.from('payments').select('amount, status'),
        supabase.from('alerts').select('*').eq('is_dismissed', false).order('created_at', { ascending: false }).limit(5),
        supabase.from('contracts').select('id, start_date, end_date, monthly_rent, is_active, tenant:tenants(full_name), unit:units(unit_number, building:buildings(name))').order('created_at', { ascending: false }).limit(5),
      ]);

      const allPayments = paymentsData.data || [];
      const startOfMonth = new Date(); startOfMonth.setDate(1); startOfMonth.setHours(0,0,0,0);
      const monthlyIncome = allPayments.filter(p => p.status === 'paid').reduce((s, p) => s + Number(p.amount), 0);
      const totalPaid = allPayments.filter(p => p.status === 'paid').reduce((s, p) => s + Number(p.amount), 0);
      const totalPending = allPayments.filter(p => p.status === 'pending').reduce((s, p) => s + Number(p.amount), 0);
      const totalOverdue = allPayments.filter(p => p.status === 'overdue').reduce((s, p) => s + Number(p.amount), 0);

      const units = unitsData.data || [];
      setStats({
        totalBuildings: buildingsData.data?.length || 0,
        totalUnits: units.length,
        rentedUnits: units.filter(u => u.status === 'rented').length,
        vacantUnits: units.filter(u => u.status === 'vacant').length,
        maintenanceUnits: units.filter(u => u.status === 'maintenance').length,
        totalTenants: tenantsCount.count || 0,
        activeContracts: activeContractsCount.count || 0,
        expiredContracts: expiredCount.count || 0,
        overduePayments: overdueCount.count || 0,
        monthlyIncome,
        totalPaid,
        totalPending,
        totalOverdue,
      });

      setBuildings((buildingsData.data || []) as Building[]);
      setAlerts((alertsData.data || []) as Alert[]);
      setRecentContracts((recentContractsData.data || []) as any);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
    </div>
  );

  const revenueData = [
    { name: 'المدفوعة', value: stats?.totalPaid || 0, color: '#2563EB' },
    { name: 'قيد الانتظار', value: stats?.totalPending || 0, color: '#F59E0B' },
    { name: 'المتأخرة', value: stats?.totalOverdue || 0, color: '#EF4444' },
  ].filter(d => d.value > 0);

  const totalRevenue = (stats?.totalPaid || 0) + (stats?.totalPending || 0) + (stats?.totalOverdue || 0);

  const fmtDate = (d: string) => formatDate(d, date_format);

  const quickActions = [
    { label: 'إضافة مبنى', icon: Building2, color: 'bg-blue-100 text-blue-600', href: '/buildings' },
    { label: 'إضافة عقد', icon: FileText, color: 'bg-green-100 text-green-600', href: '/contracts' },
    { label: 'إضافة مستأجر', icon: Users, color: 'bg-orange-100 text-orange-600', href: '/tenants' },
    { label: 'إضافة دفعة', icon: CreditCard, color: 'bg-purple-100 text-purple-600', href: '/payments' },
  ];

  return (
    <div className="space-y-6 animate-fade-in" style={{ fontFamily: "'Tajawal', sans-serif" }}>

      {/* ── Header ── */}
      <div>
        <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-2">
          مرحباً، {profile?.full_name || 'مستخدم'} 👋
        </h1>
        <p className="text-slate-500 text-sm mt-0.5">نظرة عامة على حالة المباني والوحدات</p>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            label: 'إجمالي الإيرادات هذا الشهر',
            value: formatCurrency(stats?.monthlyIncome ?? 0, currency),
            icon: TrendingUp,
            iconBg: 'bg-blue-100',
            iconColor: 'text-blue-600',
            valueColor: 'text-blue-700',
            href: '/payments',
          },
          {
            label: 'إجمالي المباني',
            value: stats?.totalBuildings,
            icon: Building2,
            iconBg: 'bg-indigo-100',
            iconColor: 'text-indigo-600',
            href: '/buildings',
          },
          {
            label: 'الوحدات المؤجرة',
            value: `${stats?.rentedUnits} من ${stats?.totalUnits}`,
            icon: Home,
            iconBg: 'bg-green-100',
            iconColor: 'text-green-600',
            valueColor: 'text-green-700',
            href: '/units?status=rented',
          },
          {
            label: 'الوحدات الشاغرة',
            value: stats?.vacantUnits,
            icon: Home,
            iconBg: 'bg-amber-100',
            iconColor: 'text-amber-600',
            valueColor: 'text-amber-700',
            href: '/units?status=vacant',
          },
          {
            label: 'العقود المتأخرة',
            value: stats?.overduePayments,
            icon: AlertTriangle,
            iconBg: 'bg-red-100',
            iconColor: 'text-red-600',
            valueColor: 'text-red-700',
            href: '/payments?status=overdue',
          },
        ].map((kpi, i) => (
          <Link key={i} to={kpi.href}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_8px_24px_rgba(15,23,42,0.06)] hover:shadow-[0_16px_40px_rgba(15,23,42,0.10)] hover:-translate-y-1 transition-all flex items-center gap-3 col-span-1"
          >
            <div className={`w-11 h-11 rounded-xl ${kpi.iconBg} flex items-center justify-center shrink-0`}>
              <kpi.icon className={`h-5 w-5 ${kpi.iconColor}`} />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 leading-snug">{kpi.label}</p>
              <p className={`text-lg font-bold truncate ${kpi.valueColor || 'text-slate-800'}`}>{kpi.value}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* ── Row 2: Buildings | Alerts | Revenue Summary ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Buildings */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] flex flex-col">
          <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-100">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-blue-600" /> المباني
            </h2>
            <Link to="/buildings" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              عرض الكل <ArrowLeft className="h-3 w-3" />
            </Link>
          </div>
          <ScrollArea className="flex-1 max-h-72 px-4 py-3">
            {buildings.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">لا توجد مباني</div>
            ) : (
              <div className="space-y-2">
                {buildings.slice(0, 5).map(b => <BuildingRow key={b.id} building={b} />)}
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Alerts */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] flex flex-col">
          <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-100">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <Bell className="h-4 w-4 text-orange-500" /> التنبيهات
            </h2>
            <Link to="/alerts" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              عرض الكل <ArrowLeft className="h-3 w-3" />
            </Link>
          </div>
          <ScrollArea className="flex-1 max-h-72 px-4 py-3">
            {alerts.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">لا توجد تنبيهات</div>
            ) : (
              <div className="space-y-2">
                {alerts.map(a => <AlertRow key={a.id} alert={a} />)}
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Revenue Summary Donut */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] flex flex-col">
          <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-100">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <PieChart className="h-4 w-4 text-blue-600" /> ملخص الإيرادات
            </h2>
            <Link to="/finance" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              عرض التقرير <ArrowLeft className="h-3 w-3" />
            </Link>
          </div>
          <div className="flex-1 px-4 py-4 flex flex-col items-center justify-center">
            {totalRevenue > 0 ? (
              <>
                <div className="relative w-48 h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsPie>
                      <Pie data={revenueData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" strokeWidth={2}>
                        {revenueData.map((e, i) => <Cell key={i} fill={e.color} />)}
                      </Pie>
                      <Tooltip formatter={(v: number) => formatCurrency(v, currency)} />
                    </RechartsPie>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-bold text-slate-800">{totalRevenue.toLocaleString('en-US')}</span>
                    <span className="text-xs font-semibold text-slate-600">{currency === 'OMR' ? 'ريال عماني' : currency === 'SAR' ? 'ريال سعودي' : currency === 'AED' ? 'درهم إماراتي' : currency === 'USD' ? 'دولار أمريكي' : currency}</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">إجمالي الإيرادات</span>
                  </div>
                </div>
                <div className="flex flex-wrap justify-center gap-3 mt-3">
                  {revenueData.map((d, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: d.color }} />
                      <span className="text-slate-600">{d.name}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-8 text-slate-400 text-sm">لا توجد بيانات</div>
            )}
          </div>
        </div>
      </div>

      {/* ── Row 3: Recent Contracts | Quick Actions ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Recent Contracts */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
          <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-100">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-blue-600" /> العقود الأخيرة
            </h2>
            <Link to="/contracts" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              عرض الكل <ArrowLeft className="h-3 w-3" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  {['#', 'المستأجر', 'العقار', 'نوع العقد', 'تاريخ النهاية', 'القيمة', 'الحالة'].map(h => (
                    <th key={h} className="px-4 py-3 text-right text-xs font-semibold text-slate-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentContracts.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-8 text-slate-400">لا توجد عقود</td></tr>
                ) : recentContracts.map((c, i) => {
                  const expired = new Date(c.end_date) < new Date();
                  const expiring = !expired && (new Date(c.end_date).getTime() - Date.now()) < 30 * 86400000;
                  return (
                    <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50/60 cursor-pointer transition-colors"
                      onClick={() => navigate(`/contracts?contractId=${c.id}`)}>
                      <td className="px-4 py-3 text-slate-400 text-xs">{i + 1}</td>
                      <td className="px-4 py-3 font-medium text-slate-800">{c.tenant?.full_name}</td>
                      <td className="px-4 py-3 text-slate-600 text-xs">{c.unit?.building?.name} - وحدة {c.unit?.unit_number}</td>
                      <td className="px-4 py-3 text-slate-600 text-xs">إيجار تجاري</td>
                      <td className="px-4 py-3 text-slate-600 text-xs">{fmtDate(c.end_date)}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{formatCurrency(c.monthly_rent, currency)}</td>
                      <td className="px-4 py-3">
                        {expired ? (
                          <span className="px-2 py-0.5 rounded-full text-xs bg-red-100 text-red-700 font-medium">منتهي</span>
                        ) : expiring ? (
                          <span className="px-2 py-0.5 rounded-full text-xs bg-amber-100 text-amber-700 font-medium">قيد الانتظار</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-xs bg-green-100 text-green-700 font-medium">نشط</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
          <div className="px-5 pt-5 pb-3 border-b border-slate-100">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <Zap className="h-4 w-4 text-yellow-500" /> إجراءات سريعة
            </h2>
          </div>
          <div className="p-5 grid grid-cols-2 gap-3">
            {quickActions.map((a, i) => (
              <Link key={i} to={a.href}
                className="flex flex-col items-center gap-2 p-4 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/40 transition-all group">
                <div className={`w-11 h-11 rounded-xl ${a.color} flex items-center justify-center`}>
                  <a.icon className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold text-slate-700 text-center leading-snug">{a.label}</span>
              </Link>
            ))}
          </div>
          {/* Mini extra stats – as links */}
          <div className="px-5 pb-5 space-y-2">
            <Link to="/tenants" className="flex items-center justify-between bg-slate-50 hover:bg-blue-50 rounded-xl px-4 py-2.5 transition-colors group">
              <span className="text-xs text-slate-500 group-hover:text-blue-600 transition-colors">إجمالي المستأجرين</span>
              <span className="font-bold text-slate-800 group-hover:text-blue-700 transition-colors">{stats?.totalTenants}</span>
            </Link>
            <Link to="/contracts?status=active" className="flex items-center justify-between bg-slate-50 hover:bg-green-50 rounded-xl px-4 py-2.5 transition-colors group">
              <span className="text-xs text-slate-500 group-hover:text-green-700 transition-colors">العقود النشطة</span>
              <span className="font-bold text-green-700">{stats?.activeContracts}</span>
            </Link>
            <Link to="/contracts?status=expired" className="flex items-center justify-between bg-slate-50 hover:bg-red-50 rounded-xl px-4 py-2.5 transition-colors group">
              <span className="text-xs text-slate-500 group-hover:text-red-600 transition-colors">العقود المنتهية</span>
              <span className="font-bold text-red-600">{stats?.expiredContracts}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ── Gantt Chart ── */}
      <ContractsGanttChart />
    </div>
  );
}

/* ─── Sub-components ─── */

function BuildingRow({ building }: { building: Building }) {
  const [unitStats, setUnitStats] = useState({ rented: 0, vacant: 0 });
  useEffect(() => {
    supabase.from('units').select('status').eq('building_id', building.id).then(({ data }) => {
      if (data) setUnitStats({ rented: data.filter(u => u.status === 'rented').length, vacant: data.filter(u => u.status === 'vacant').length });
    });
  }, [building.id]);

  return (
    <Link to={`/units?building=${building.id}`}
      className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors">
      {/* Right side: name + address + badges */}
      <div className="flex-1 min-w-0 text-right">
        <p className="font-semibold text-sm text-slate-800 leading-snug truncate">{building.name}</p>
        <p className="text-xs text-slate-400 truncate">{building.address || 'بدون عنوان'}</p>
        <div className="flex gap-1.5 mt-1.5 justify-end">
          <span className="px-2 py-0.5 rounded-full text-xs bg-green-100 text-green-700 font-medium">{unitStats.rented} مؤجرة</span>
          <span className="px-2 py-0.5 rounded-full text-xs bg-amber-100 text-amber-700 font-medium">{unitStats.vacant} شاغرة</span>
        </div>
      </div>
      {/* Left side: icon */}
      <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-blue-100 to-sky-50 border border-blue-100 flex items-center justify-center shrink-0">
        <Building2 className="h-6 w-6 text-blue-500" />
      </div>
    </Link>
  );
}

function AlertRow({ alert }: { alert: Alert }) {
  const typeMap: Record<string, { bg: string; iconBg: string; iconColor: string; border: string }> = {
    payment_overdue:      { bg: 'bg-red-50/40',    iconBg: 'bg-red-500',    iconColor: 'text-white', border: 'border-red-100' },
    contract_expiring:    { bg: 'bg-amber-50/40',  iconBg: 'bg-amber-500',  iconColor: 'text-white', border: 'border-amber-100' },
    contract_expired:     { bg: 'bg-violet-50/40', iconBg: 'bg-violet-500', iconColor: 'text-white', border: 'border-violet-100' },
    maintenance_required: { bg: 'bg-blue-50/40',   iconBg: 'bg-blue-500',   iconColor: 'text-white', border: 'border-blue-100' },
  };
  const style = typeMap[alert.alert_type] || { bg: 'bg-slate-50', iconBg: 'bg-slate-400', iconColor: 'text-white', border: 'border-slate-100' };
  return (
    <div className={`flex items-start gap-3 p-3 rounded-xl border ${style.border} ${style.bg}`}>
      {/* Right: content */}
      <div className="flex-1 min-w-0 text-right">
        <p className="text-sm font-bold text-slate-800 leading-snug">{alert.title}</p>
        <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{alert.message}</p>
      </div>
      {/* Left: icon */}
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${style.iconBg}`}>
        <Bell className={`h-4 w-4 ${style.iconColor}`} />
      </div>
    </div>
  );
}
