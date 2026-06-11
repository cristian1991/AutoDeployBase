import { NavLink } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { cn } from '@/lib/utils';
import { LayoutDashboard, ShoppingBag, Key, Settings, ExternalLink, BookOpen, Store } from 'lucide-react';

const navigation = [
  { name: 'Overview', href: '/_adb/admin/overview', icon: LayoutDashboard },
  { name: 'Marketplace', href: '/_adb/admin/marketplace', icon: Store },
  { name: 'Purchases', href: '/_adb/admin/purchases', icon: ShoppingBag },
  { name: 'Licenses', href: '/_adb/admin/licenses', icon: Key },
  { name: 'Settings', href: '/_adb/admin/settings', icon: Settings },
  { name: 'Docs', href: '/_adb/admin/docs', icon: BookOpen }
];

export function Sidebar() {
  const { user } = useAuth();

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0">
      <div className="flex flex-col flex-grow pt-5 bg-card border-r border-border overflow-y-auto">
        <div className="flex items-center flex-shrink-0 px-4">
          <a href="/_adb/admin/overview" className="flex items-center space-x-2 group">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center transition-transform group-hover:scale-105">
              <svg className="w-5 h-5 text-primary-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3l7 4v5c0 5-3.5 8.5-7 9-3.5-.5-7-4-7-9V7l7-4z" />
              </svg>
            </div>
            <span className="text-xl font-bold text-foreground">ADB Admin</span>
          </a>
        </div>

        <nav className="flex-1 px-3 mt-8 space-y-1">
          {navigation.map((item) => (
            <NavLink
              key={item.name}
              to={item.href}
              className={({ isActive }) =>
                cn(
                  'group flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon className={cn('mr-3 h-5 w-5 transition-transform', isActive ? '' : 'group-hover:scale-110')} />
                  {item.name}
                  {isActive ? <div className="ml-auto h-1.5 w-1.5 rounded-full bg-primary-foreground" /> : null}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="px-3 py-4">
          <div className="rounded-lg bg-muted/50 p-4">
            <h4 className="text-sm font-medium text-foreground">Quick Links</h4>
            <div className="mt-3 space-y-2">
              <a href="https://api.codenexus.cloud" target="_blank" rel="noreferrer" className="flex items-center text-sm text-muted-foreground hover:text-primary transition-colors">
                <ExternalLink className="w-4 h-4 mr-2" />
                Billing Portal
              </a>
              <a href="https://docs.codenexus.cloud" target="_blank" rel="noreferrer" className="flex items-center text-sm text-muted-foreground hover:text-primary transition-colors">
                <ExternalLink className="w-4 h-4 mr-2" />
                Documentation
              </a>
            </div>
          </div>
        </div>

        <div className="flex-shrink-0 p-4 border-t border-border">
          <div className="flex items-center">
            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center ring-2 ring-primary/20">
              <span className="text-sm font-medium text-primary">
                {user?.name?.[0] || user?.email?.[0] || 'U'}
              </span>
            </div>
            <div className="ml-3 min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground truncate">{user?.name || 'User'}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email || 'No email'}</p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
