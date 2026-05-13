import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AppSidebar } from './AppSidebar';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Menu } from 'lucide-react';
import { useSessionTimeout } from '@/hooks/useSessionTimeout';

export function AppLayout() {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  useSessionTimeout();

  return (
    <div className="min-h-screen">
      {/* Mobile menu button */}
      <div className="lg:hidden fixed top-4 right-4 z-50">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setIsMobileOpen(!isMobileOpen)}
          className="bg-white shadow-md border-slate-200 rounded-xl"
        >
          <Menu className="h-5 w-5 text-slate-600" />
        </Button>
      </div>

      {/* Mobile overlay */}
      {isMobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/30 backdrop-blur-sm"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={cn('hidden lg:block', isMobileOpen && 'block')}>
        <AppSidebar isCollapsed={isCollapsed} onToggle={() => setIsCollapsed(!isCollapsed)} />
      </div>

      {/* Main content */}
      <main
        className={cn(
          'min-h-screen transition-all duration-300',
          isCollapsed ? 'lg:mr-16' : 'lg:mr-64'
        )}
      >
        <div className="container mx-auto p-4 lg:p-6 max-w-[1400px]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
