import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSystemSettings } from '@/hooks/useSystemSettings';
import { formatCurrency } from '@/lib/formatters';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  TrendingUp,
  DollarSign,
  CreditCard,
  AlertCircle,
  Building2,
  Loader2,
  FileWarning,
  PieChart as PieChartIcon,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';

interface FinancialStats {
  totalRevenue: number;
  totalCollected: number;
  totalPending: number;
  totalOverdue: number;
  collectionRate: number;
  expiredContractsCount: number;
  monthlyData: { month: string; collected: number; pending: number }[];
  buildingRevenue: { name: string; revenue: number; units: number }[];
  paymentStatusData: { name: string; value: number; color: string }[];
}

const CHART_COLORS = {
  collected: '#22C55E',
  pending: '#F59E0B',
  overdue: '#EF4444',
  primary: '#2563EB',
};

const tooltipStyle = {
  backgroundColor: '#fff',
  border: '1px solid #E2E8F0',
  borderRadius: '14px',
  boxShadow: '0 10px 30px rgba(15,23,42,0.10)',
  direction: 'rtl' as const,
  padding: '10px 14px',
  fontSize: '13px',
};

export default function Finance() {
  const { currency } = useSystemSettings();
  const [stats, setStats] = useState<FinancialStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [startDate, setStartDate] = useState(`${new Date().getFullYear()}-01-01`);
  const [endDate, setEndDate] = useState(`${new Date().getFullYear()}-12-31`);
  const [selectedBuilding, setSelectedBuilding] = useState('all');
  const [buildings, setBuildings] = useState<{id: string, name: string}[]>([]);

  useEffect(() => {
    fetchFinancialData();
  }, [startDate, endDate, selectedBuilding]);

  const fetchFinancialData = async () => {
    try {
      setIsLoading(true);

      const { data: payments } = await supabase
        .from('payments')
        .select(`
          *,
          contract:contracts(
            *,
            unit:units(*, building:buildings(*))
          )
        `)
        .gte('for_month', startDate)
        .lte('for_month', endDate);

      const { data: buildingsData } = await supabase
        .from('buildings')
        .select('*, units(*)');

      if (buildingsData) setBuildings(buildingsData);

      const { data: contractsData } = await supabase
        .from('contracts')
        .select('*, unit:units(*)');

      const allPayments = payments || [];
      const allContracts = contractsData || [];

      const filteredPayments = selectedBuilding === 'all'
        ? allPayments
        : allPayments.filter(p => p.contract?.unit?.building_id === selectedBuilding);

      const filteredContracts = selectedBuilding === 'all'
        ? allContracts
        : allContracts.filter(c => c.unit?.building_id === selectedBuilding);

      const expiredContractsCount = filteredContracts.filter(c => !c.is_active || new Date(c.end_date) < new Date()).length;

      const totalCollected = filteredPayments.filter(p => p.status === 'paid').reduce((s, p) => s + Number(p.amount), 0);
      const totalPending = filteredPayments.filter(p => p.status === 'pending').reduce((s, p) => s + Number(p.amount), 0);
      const totalOverdue = filteredPayments.filter(p => p.status === 'overdue').reduce((s, p) => s + Number(p.amount), 0);
      const totalRevenue = totalCollected + totalPending + totalOverdue;
      const collectionRate = totalRevenue > 0 ? (totalCollected / totalRevenue) * 100 : 0;

      const monthsMap = new Map<string, { collected: number, pending: number }>();
      filteredPayments.forEach(p => {
        const monthKey = p.for_month.substring(0, 7);
        if (!monthsMap.has(monthKey)) monthsMap.set(monthKey, { collected: 0, pending: 0 });
        const m = monthsMap.get(monthKey)!;
        if (p.status === 'paid') m.collected += Number(p.amount);
        else m.pending += Number(p.amount);
      });

      const monthlyData = Array.from(monthsMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([monthStr, data]) => {
          const [y, m] = monthStr.split('-');
          const date = new Date(parseInt(y), parseInt(m) - 1);
          return {
            month: date.toLocaleDateString('ar-SA', { month: 'short', year: 'numeric', numberingSystem: 'latn' }),
            collected: data.collected,
            pending: data.pending,
          };
        });

      const buildingRevenue = (buildingsData || [])
        .filter(b => selectedBuilding === 'all' || b.id === selectedBuilding)
        .map(b => {
          const bp = filteredPayments.filter(p => p.contract?.unit?.building_id === b.id && p.status === 'paid');
          return { name: b.name, revenue: bp.reduce((s, p) => s + Number(p.amount), 0), units: b.units?.length || 0 };
        }).filter(b => b.revenue > 0).sort((a, b) => b.revenue - a.revenue);

      const paymentStatusData = [
        { name: 'مدفوع', value: filteredPayments.filter(p => p.status === 'paid').length, color: CHART_COLORS.collected },
        { name: 'قيد الانتظار', value: filteredPayments.filter(p => p.status === 'pending').length, color: CHART_COLORS.pending },
        { name: 'متأخر', value: filteredPayments.filter(p => p.status === 'overdue').length, color: CHART_COLORS.overdue },
      ].filter(d => d.value > 0);

      setStats({ totalRevenue, totalCollected, totalPending, totalOverdue, collectionRate, expiredContractsCount, monthlyData, buildingRevenue, paymentStatusData });
    } catch (error) {
      console.error('Error fetching financial data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in" style={{ fontFamily: "'Tajawal', sans-serif" }}>

      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-100 flex items-center justify-center">
            <DollarSign className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-slate-800">التقارير المالية</h1>
            <p className="text-slate-500 text-sm">نظرة شاملة على الأداء المالي</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <Select value={selectedBuilding} onValueChange={setSelectedBuilding}>
            <SelectTrigger className="w-[180px]">
              <Building2 className="h-4 w-4 ml-2" />
              <SelectValue placeholder="جميع المباني" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">جميع المباني</SelectItem>
              {buildings.map((b) => (
                <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2">
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-36" />
            <span className="text-sm text-slate-400">إلى</span>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-36" />
          </div>
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'إجمالي الإيرادات', value: formatCurrency(stats?.totalRevenue ?? 0, currency), sub: 'المبلغ الإجمالي للفترة', icon: DollarSign, iconBg: 'bg-blue-100', iconColor: 'text-blue-600', valueColor: 'text-blue-700' },
          { label: 'إجمالي المبالغ المدفوعة', value: formatCurrency(stats?.totalCollected ?? 0, currency), sub: `${stats?.collectionRate.toFixed(1)}% نسبة التحصيل`, icon: TrendingUp, iconBg: 'bg-green-100', iconColor: 'text-green-600', valueColor: 'text-green-700' },
          { label: 'قيد الانتظار', value: formatCurrency(stats?.totalPending ?? 0, currency), icon: CreditCard, iconBg: 'bg-amber-100', iconColor: 'text-amber-600', valueColor: 'text-amber-700' },
          { label: 'إجمالي المبالغ المتأخرة', value: formatCurrency(stats?.totalOverdue ?? 0, currency), icon: AlertCircle, iconBg: 'bg-red-100', iconColor: 'text-red-600', valueColor: 'text-red-700' },
          { label: 'العقود المنتهية', value: stats?.expiredContractsCount ?? 0, icon: FileWarning, iconBg: 'bg-red-100', iconColor: 'text-red-600', valueColor: 'text-red-700' },
        ].map((kpi, i) => (
          <div key={i} className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] p-5 flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl ${kpi.iconBg} flex items-center justify-center shrink-0`}>
              <kpi.icon className={`h-5 w-5 ${kpi.iconColor}`} />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 leading-snug">{kpi.label}</p>
              <p className={`text-lg font-bold truncate mt-0.5 ${kpi.valueColor}`}>{kpi.value}</p>
              {kpi.sub && <p className="text-xs text-slate-400 mt-0.5">{kpi.sub}</p>}
            </div>
          </div>
        ))}
      </div>

      {/* ── Charts Row ── */}
      <div className="grid gap-6 lg:grid-cols-2">

        {/* Monthly Revenue – horizontal bars (RTL: bars grow left via negative values) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
          <div className="flex items-center justify-end gap-2 px-6 pt-6 pb-2">
            <h2 className="font-bold text-slate-800">الإيرادات الشهرية</h2>
            <TrendingUp className="h-4 w-4 text-blue-600" />
          </div>
          <div className="px-4 pb-6">
            <div className="h-[380px]" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats?.monthlyData?.map(d => ({ ...d, collected: -d.collected, pending: -d.pending }))}
                  layout="vertical" barGap={4} barCategoryGap="18%"
                  margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => `${Math.abs(v / 1000).toFixed(0)}ك`}
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false} tickLine={false}
                  />
                  <YAxis
                    dataKey="month" type="category" orientation="right"
                    width={100}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false} tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatCurrency(Math.abs(value), currency)]}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="collected" name="محصّل" fill={CHART_COLORS.collected} radius={[0, 8, 8, 0]} barSize={10} />
                  <Bar dataKey="pending" name="غير محصّل" fill={CHART_COLORS.pending} radius={[0, 8, 8, 0]} barSize={10} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Payment Status Pie */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
          <div className="flex items-center justify-end gap-2 px-6 pt-6 pb-2">
            <h2 className="font-bold text-slate-800">حالة الدفعات</h2>
            <PieChartIcon className="h-4 w-4 text-blue-600" />
          </div>
          <div className="px-4 pb-6">
            <div className="h-[380px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats?.paymentStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={0}
                    outerRadius={95}
                    strokeWidth={2}
                    stroke="#fff"
                    label={({ cx, cy, midAngle, outerRadius: or, percent }) => {
                      const RADIAN = Math.PI / 180;
                      const radius = or + 25;
                      const x = cx + radius * Math.cos(-midAngle * RADIAN);
                      const y = cy + radius * Math.sin(-midAngle * RADIAN);
                      return (
                        <text x={x} y={y} fill="#64748B" fontSize={12} fontWeight={600} textAnchor="middle" dominantBaseline="central">
                          {`${(percent * 100).toFixed(0)}%`}
                        </text>
                      );
                    }}
                    labelLine={{ strokeWidth: 1, stroke: '#CBD5E1', type: 'line' }}
                  >
                    {stats?.paymentStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => [`${value} دفعة`]} contentStyle={tooltipStyle} />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    formatter={(value: string) => <span className="text-sm text-slate-600 mx-1">{value}</span>}
                    iconType="circle"
                    iconSize={10}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* ── Building Revenue (RTL: Y-axis right) ── */}
      {stats?.buildingRevenue && stats.buildingRevenue.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
          <div className="flex items-center justify-end gap-2 px-6 pt-6 pb-2">
            <h2 className="font-bold text-slate-800">إيرادات المباني</h2>
            <Building2 className="h-4 w-4 text-blue-600" />
          </div>
          <div className="px-4 pb-6">
            <div className="h-[320px]" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.buildingRevenue} barCategoryGap="30%" margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="name" reversed tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis orientation="right" tickFormatter={(v) => `${(v / 1000).toFixed(0)}ك`} tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(value: number) => [formatCurrency(value, currency)]} contentStyle={tooltipStyle} />
                  <Bar dataKey="revenue" name="الإيرادات" fill={CHART_COLORS.primary} radius={[8, 8, 0, 0]} barSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
