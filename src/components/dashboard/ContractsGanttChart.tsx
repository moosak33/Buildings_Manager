import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronRight, ChevronLeft, CalendarRange, Loader2 } from 'lucide-react';
import { differenceInDays, isAfter, isBefore, addDays, parseISO } from 'date-fns';
import { ar } from 'date-fns/locale';

interface ContractData {
  id: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  tenants: { full_name: string } | null;
  units: { unit_number: string; buildings: { name: string } | null } | null;
}

const MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

export function ContractsGanttChart() {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const navigate = useNavigate();

  const { data: contracts, isLoading } = useQuery({
    queryKey: ['contracts-gantt', selectedYear],
    queryFn: async () => {
      const yearStart = `${selectedYear}-01-01`;
      const yearEnd = `${selectedYear}-12-31`;

      const { data, error } = await supabase
        .from('contracts')
        .select(`
          id,
          start_date,
          end_date,
          is_active,
          tenants ( full_name ),
          units ( unit_number, buildings ( name ) )
        `)
        // Contracts that overlap with the selected year
        .lte('start_date', yearEnd)
        .gte('end_date', yearStart);

      if (error) throw error;
      return data as ContractData[];
    },
  });

  const getContractStatusInfo = (contract: ContractData) => {
    const today = new Date();
    const endDate = parseISO(contract.end_date);
    
    // Check if expired
    if (isBefore(endDate, today) || !contract.is_active) {
      return {
        label: 'منتهي',
        classes: 'bg-destructive/10 border-destructive/20 text-destructive shadow-[0_4px_12px_rgba(239,68,68,0.1)]',
      };
    }

    // Check if expiring soon (<= 30 days)
    const thirtyDaysFromNow = addDays(today, 30);
    if (isBefore(endDate, thirtyDaysFromNow)) {
      return {
        label: 'قارب على الانتهاء',
        classes: 'bg-warning/20 border-warning/30 text-warning shadow-[0_4px_12px_rgba(245,158,11,0.15)]',
      };
    }

    // Active
    return {
      label: 'نشط',
      classes: 'bg-success/20 border-success/30 text-success shadow-[0_4px_12px_rgba(16,185,129,0.15)]',
    };
  };

  const calculateBarStyles = (contract: ContractData) => {
    const yearStart = new Date(selectedYear, 0, 1);
    const yearEnd = new Date(selectedYear, 11, 31);
    const totalDays = differenceInDays(yearEnd, yearStart) + 1;

    const startDate = parseISO(contract.start_date);
    const endDate = parseISO(contract.end_date);

    // Calculate effective start and end within the selected year
    const effectiveStart = isBefore(startDate, yearStart) ? yearStart : startDate;
    const effectiveEnd = isAfter(endDate, yearEnd) ? yearEnd : endDate;

    // Calculate percentages
    const daysFromStart = differenceInDays(effectiveStart, yearStart);
    const durationDays = differenceInDays(effectiveEnd, effectiveStart) + 1;

    // We use right/left based on LTR/RTL. Since the app is RTL, "right" is the start.
    const startPercentage = (daysFromStart / totalDays) * 100;
    const widthPercentage = (durationDays / totalDays) * 100;

    return {
      right: `${startPercentage}%`,
      width: `${widthPercentage}%`,
    };
  };

  return (
    <Card className="border-0 shadow-md col-span-full">
      <CardHeader className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <CalendarRange className="h-5 w-5" />
          المخطط الزمني للعقود
        </CardTitle>
        
        <div className="flex items-center gap-4 bg-muted/50 p-1 rounded-md">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setSelectedYear(y => y - 1)}
            className="h-8 w-8"
          >
            <ChevronRight className="h-4 w-4" /> {/* Right arrow goes back in time in RTL */}
          </Button>
          <span className="font-bold w-12 text-center">{selectedYear}</span>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setSelectedYear(y => y + 1)}
            className="h-8 w-8"
          >
            <ChevronLeft className="h-4 w-4" /> {/* Left arrow goes forward in RTL */}
          </Button>
        </div>
      </CardHeader>
      
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : !contracts || contracts.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <CalendarRange className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>لا توجد عقود ممتدة في هذه السنة</p>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <div className="min-w-[800px]">
              {/* Timeline Header (Months) */}
              <div className="grid grid-cols-[200px_1fr] gap-4 mb-4">
                <div className="font-semibold text-muted-foreground text-sm flex items-center">
                  تفاصيل العقد
                </div>
                <div className="grid grid-cols-12 gap-0 border-b pb-2">
                  {MONTHS.map((month, idx) => (
                    <div key={idx} className="text-center text-xs font-medium text-muted-foreground border-r border-border/50 last:border-l">
                      {month}
                    </div>
                  ))}
                </div>
              </div>

              {/* Contracts Rows */}
              <div className="space-y-4">
                {contracts.map(contract => {
                  const status = getContractStatusInfo(contract);
                  const styles = calculateBarStyles(contract);
                  const tenantName = contract.tenants?.full_name || 'غير معروف';
                  const unitLabel = `${contract.units?.buildings?.name || ''} - وحدة ${contract.units?.unit_number || ''}`;

                  return (
                    <div key={contract.id} className="grid grid-cols-[200px_1fr] gap-4 items-center group">
                      {/* Contract Info */}
                      <div 
                        className="truncate text-sm pr-2 cursor-pointer hover:text-primary transition-colors"
                        onClick={() => navigate(`/contracts?contractId=${contract.id}`)}
                      >
                        <div className="font-medium truncate" title={tenantName}>{tenantName}</div>
                        <div className="text-xs text-muted-foreground truncate" title={unitLabel}>{unitLabel}</div>
                      </div>

                      {/* Timeline Bar Area */}
                      <div className="relative h-10 w-full rounded-md bg-secondary/30 overflow-hidden flex items-center">
                        {/* Month dividers for visual aid */}
                        <div className="absolute inset-0 grid grid-cols-12 pointer-events-none">
                          {Array.from({ length: 12 }).map((_, i) => (
                            <div key={i} className="border-r border-border/20 h-full last:border-l"></div>
                          ))}
                        </div>

                        {/* The actual contract bar */}
                        <div 
                          className={`absolute h-8 rounded-md border backdrop-blur-md transition-all duration-300 flex items-center px-2 cursor-pointer hover:brightness-110 hover:scale-[1.01] ${status.classes}`}
                          style={{
                            right: styles.right,
                            width: styles.width,
                            minWidth: '24px' // ensure it's clickable even if very short
                          }}
                          onClick={() => navigate(`/contracts?contractId=${contract.id}`)}
                          title={`${status.label}\nمن: ${contract.start_date}\nإلى: ${contract.end_date}`}
                        >
                          {/* Label inside bar if wide enough */}
                          <span className="truncate text-[10px] font-bold mx-auto opacity-0 group-hover:opacity-100 transition-opacity">
                            {status.label}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
