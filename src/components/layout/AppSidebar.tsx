import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Building2,
  Home,
  Users,
  FileText,
  CreditCard,
  Bell,
  FolderOpen,
  Gavel,
  BarChart3,
  Receipt,
  Settings,
  LogOut,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { title: 'لوحة التحكم', href: '/', icon: Home },
  { title: 'المباني', href: '/buildings', icon: Building2 },
  { title: 'الوحدات', href: '/units', icon: Building2 },
  { title: 'المستأجرين', href: '/tenants', icon: Users },
  { title: 'العقود', href: '/contracts', icon: FileText },
  { title: 'الدفعات', href: '/payments', icon: CreditCard },
  { title: 'التنبيهات', href: '/alerts', icon: Bell },
  { title: 'المستندات', href: '/documents', icon: FolderOpen },
  { title: 'القضايا', href: '/cases', icon: Gavel },
  { title: 'التقارير', href: '/reports', icon: BarChart3 },
  { title: 'المالية', href: '/finance', icon: Receipt },
];

interface AppSidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
}

export function AppSidebar({ isCollapsed, onToggle }: AppSidebarProps) {
  const location = useLocation();
  const { profile, signOut, isAdmin } = useAuth();

  return (
    <aside
      dir="rtl"
      className={cn(
        'fixed top-0 right-0 z-40 h-screen transition-all duration-300',
        'bg-white border-l border-slate-200 shadow-[0_0_32px_rgba(15,23,42,0.06)]',
        isCollapsed ? 'w-16' : 'w-64'
      )}
    >
      <div className="flex h-full flex-col">
        {/* Header */}
        <div
          className={cn(
            'flex h-16 items-center border-b border-slate-100 overflow-hidden',
            isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          )}
        >
          {!isCollapsed && (
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-sky-400 flex items-center justify-center shadow-md shrink-0">
                <Building2 className="h-4 w-4 text-white" />
              </div>
              <h1 className="text-[15px] font-bold text-slate-800 truncate">إدارة المباني</h1>
            </div>
          )}
          {isCollapsed && (
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-sky-400 flex items-center justify-center shadow-md">
              <Building2 className="h-4 w-4 text-white" />
            </div>
          )}
          {!isCollapsed && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggle}
              className="h-8 w-8 shrink-0 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Toggle button when collapsed */}
        {isCollapsed && (
          <button
            onClick={onToggle}
            className="mx-auto mt-3 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        {/* Navigation */}
        <ScrollArea className="flex-1 py-4">
          <nav className="space-y-0.5 px-2">
            {navItems.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  title={isCollapsed ? item.title : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-[14px] px-3 py-2.5 text-sm font-medium transition-all duration-200',
                    isActive
                      ? 'bg-gradient-to-l from-blue-600 to-sky-400 text-white shadow-[0_8px_20px_rgba(37,99,235,0.22)]'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                  )}
                >
                  <item.icon
                    className={cn(
                      'h-[18px] w-[18px] shrink-0',
                      isActive ? 'text-white' : 'text-slate-400'
                    )}
                  />
                  {!isCollapsed && <span>{item.title}</span>}
                </Link>
              );
            })}
          </nav>
        </ScrollArea>

        {/* Footer */}
        <div className="border-t border-slate-100 p-3 space-y-1">
          {isAdmin && (
            <Link
              to="/settings"
              className={cn(
                'flex items-center gap-3 rounded-[14px] px-3 py-2.5 text-sm font-medium transition-all',
                location.pathname === '/settings'
                  ? 'bg-gradient-to-l from-blue-600 to-sky-400 text-white shadow-[0_8px_20px_rgba(37,99,235,0.22)]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
              )}
            >
              <Settings
                className={cn(
                  'h-[18px] w-[18px] shrink-0',
                  location.pathname === '/settings' ? 'text-white' : 'text-slate-400'
                )}
              />
              {!isCollapsed && <span>الإعدادات</span>}
            </Link>
          )}

          {!isCollapsed && profile && (
            <div className="px-3 py-1.5 text-xs text-slate-400 font-medium truncate">
              {profile.full_name}
            </div>
          )}

          <Button
            variant="ghost"
            onClick={signOut}
            className={cn(
              'w-full justify-start text-slate-600 hover:bg-red-50 hover:text-red-600 rounded-[14px] text-sm font-medium h-10 px-3',
              isCollapsed && 'justify-center px-0'
            )}
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" />
            {!isCollapsed && <span>تسجيل الخروج</span>}
          </Button>
        </div>
      </div>
    </aside>
  );
}
