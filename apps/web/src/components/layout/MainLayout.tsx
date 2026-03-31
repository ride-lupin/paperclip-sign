import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FileText, LogOut, Plus, User } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

export function MainLayout() {
  const { user, clearAuth } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    clearAuth();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar */}
      <aside className="hidden md:flex w-60 flex-col border-r bg-card shrink-0">
        <div className="p-6">
          <Link to="/dashboard" className="flex items-center gap-2 font-semibold text-lg">
            <FileText className="h-5 w-5 text-primary" />
            <span>ContractSign</span>
          </Link>
        </div>
        <Separator />
        <nav className="flex-1 p-4 space-y-1">
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`
            }
          >
            <FileText className="h-4 w-4" />
            대시보드
          </NavLink>
        </nav>
        <Separator />
        <div className="p-4">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="h-4 w-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.name}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              className="text-muted-foreground hover:text-foreground transition-colors"
              title="로그아웃"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Mobile header */}
        <header className="md:hidden flex items-center justify-between border-b p-4">
          <Link to="/dashboard" className="flex items-center gap-2 font-semibold">
            <FileText className="h-5 w-5 text-primary" />
            ContractSign
          </Link>
          <Button variant="ghost" size="icon" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
          </Button>
        </header>

        <div className="flex-1 overflow-auto">
          <Outlet />
        </div>
      </main>

      {/* Mobile FAB */}
      <Button
        className="fixed bottom-6 right-6 md:hidden rounded-full h-14 w-14 shadow-lg"
        size="icon"
        onClick={() => navigate('/contracts/new')}
      >
        <Plus className="h-6 w-6" />
      </Button>
    </div>
  );
}
