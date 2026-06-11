import { useMemo, useState } from 'react';
import { useLocation, NavLink } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Menu, ChevronDown, ExternalLink, LogOut, Shield, X } from 'lucide-react';

export function DashboardHeader() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pageInfo = useMemo(() => {
    const page = location.pathname.split('/').filter(Boolean).at(-1);
    const map = {
      overview: { title: `Welcome back, ${user?.name?.split(' ')[0] || 'Developer'}!`, description: 'Manage plugins, licenses, and account settings.' },
      marketplace: { title: 'Plugin Marketplace', description: 'Install and manage project plugins.' },
      purchases: { title: 'Purchase History', description: 'View orders and entitlements.' },
      licenses: { title: 'Licenses', description: 'Activate and monitor plugin licenses.' },
      settings: { title: 'Settings', description: 'Configure ADB runtime preferences.' },
      docs: { title: 'Documentation', description: 'Operational references and guides.' }
    };
    return map[page] || map.overview;
  }, [location.pathname, user?.name]);

  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="lg:hidden">
              <button type="button" className="p-2 text-muted-foreground hover:text-foreground rounded-lg hover:bg-accent transition-colors" onClick={() => setMobileMenuOpen((v) => !v)}>
                <span className="sr-only">Toggle menu</span>
                {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
            <div className="hidden lg:block">
              <h1 className="text-xl font-semibold text-foreground">{pageInfo.title}</h1>
              <p className="text-sm text-muted-foreground">{pageInfo.description}</p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <a href="https://api.codenexus.cloud" target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm">Upgrade</Button>
            </a>

            <div className="relative">
              <button onClick={() => setShowUserMenu((v) => !v)} className="flex items-center space-x-2 p-1.5 pr-3 rounded-lg hover:bg-accent transition-colors">
                <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center ring-2 ring-primary/20">
                  <span className="text-sm font-medium text-primary">{user?.name?.[0] || user?.email?.[0] || 'U'}</span>
                </div>
                <ChevronDown className="w-4 h-4 text-muted-foreground" />
              </button>

              {showUserMenu ? (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                  <div className="absolute right-0 mt-2 w-56 bg-card rounded-lg shadow-lg border border-border z-50 overflow-hidden">
                    <div className="p-3 border-b border-border">
                      <p className="text-sm font-medium text-card-foreground">{user?.name || 'User'}</p>
                      <p className="text-xs text-muted-foreground truncate">{user?.email || 'No email'}</p>
                    </div>
                    <div className="p-1">
                      <a href="/" className="flex items-center gap-2 px-3 py-2 text-sm text-card-foreground hover:bg-accent rounded transition-colors" onClick={() => setShowUserMenu(false)}>
                        <ExternalLink className="w-4 h-4" /> Back to Website
                      </a>
                      <NavLink to="/_adb/admin/overview" className="flex items-center gap-2 px-3 py-2 text-sm text-primary hover:bg-primary/10 rounded transition-colors" onClick={() => setShowUserMenu(false)}>
                        <Shield className="w-4 h-4" /> Admin Panel
                      </NavLink>
                      <button onClick={() => logout(true)} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-destructive hover:bg-destructive/10 rounded transition-colors">
                        <LogOut className="w-4 h-4" /> Sign out
                      </button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
