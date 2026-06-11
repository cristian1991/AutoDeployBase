'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Settings,
  Puzzle,
  CreditCard,
  KeyRound,
  BookOpen,
  Menu,
  X,
  LogOut,
  ChevronDown,
  Bell
} from 'lucide-react';

interface AdminLayoutProps {
  children: React.ReactNode;
}

interface MenuItem {
  id: string;
  label: string;
  icon: string;
  href: string;
  order: number;
  children?: { id: string; label: string; href: string }[];
}

// Icon mapping
const iconMap: Record<string, React.ComponentType<{ className?: string; size?: string | number }>> = {
  LayoutDashboard,
  Users,
  Settings,
  Puzzle,
  CreditCard,
  KeyRound,
  BookOpen
};

export default function AdminLayout({ children }: AdminLayoutProps) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [expandedMenus, setExpandedMenus] = useState<string[]>([]);

  // Static menus - in production these come from plugins/.config/admin-menus.json
  const menus: MenuItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard', href: '/admin', order: 0 },
    { id: 'users', label: 'Users', icon: 'Users', href: '/admin/users', order: 10 },
    { id: 'purchases', label: 'Purchases', icon: 'CreditCard', href: '/admin/purchases', order: 20 },
    { id: 'licenses', label: 'Licenses', icon: 'KeyRound', href: '/admin/licenses', order: 30 },
    { id: 'plugins', label: 'Plugins', icon: 'Puzzle', href: '/admin/plugins', order: 80 },
    {
      id: 'settings',
      label: 'Settings',
      icon: 'Settings',
      href: '/admin/settings',
      order: 100,
      children: [
        { id: 'settings-general', label: 'General', href: '/admin/settings' },
        { id: 'settings-appearance', label: 'Appearance', href: '/admin/settings/appearance' }
      ]
    },
    { id: 'docs', label: 'Docs', icon: 'BookOpen', href: '/admin/docs', order: 110 }
  ];

  // Auth check
  useEffect(() => {
    if (status === 'unauthenticated') {
      redirect('/login?callbackUrl=/admin');
    }
  }, [status]);

  // Check if user is admin
  const role = (session?.user as any)?.role;
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';

  if (status === 'loading') {
    return (
      <div className="admin-loading">
        <div className="loading-spinner" />
        <p>Loading admin panel...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="admin-unauthorized">
        <h1>Unauthorized</h1>
        <p>You do not have permission to access the admin panel.</p>
        <Link href="/">Return to Home</Link>
      </div>
    );
  }

  const toggleSubmenu = (menuId: string) => {
    setExpandedMenus(prev =>
      prev.includes(menuId)
        ? prev.filter(id => id !== menuId)
        : [...prev, menuId]
    );
  };

  const isActive = (href: string) => {
    if (href === '/admin') {
      return pathname === '/admin';
    }
    return pathname.startsWith(href);
  };

  return (
    <div className="admin-layout">
      {/* Sidebar */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : 'collapsed'}`}>
        <div className="sidebar-header">
          <Link href="/admin" className="sidebar-logo">
            {sidebarOpen ? (
              <span className="logo-text">Admin</span>
            ) : (
              <span className="logo-icon">A</span>
            )}
          </Link>
          <button
            className="sidebar-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="sidebar-nav">
          {menus.sort((a, b) => a.order - b.order).map(menu => {
            const Icon = iconMap[menu.icon] || LayoutDashboard;
            const hasChildren = menu.children && menu.children.length > 0;
            const isExpanded = expandedMenus.includes(menu.id);
            const active = isActive(menu.href);

            return (
              <div key={menu.id} className="menu-group">
                {hasChildren ? (
                  <>
                    <button
                      className={`menu-item ${active ? 'active' : ''}`}
                      onClick={() => toggleSubmenu(menu.id)}
                    >
                      <Icon className="menu-icon" size={20} />
                      {sidebarOpen && (
                        <>
                          <span className="menu-label">{menu.label}</span>
                          <ChevronDown
                            className={`menu-chevron ${isExpanded ? 'expanded' : ''}`}
                            size={16}
                          />
                        </>
                      )}
                    </button>
                    {sidebarOpen && isExpanded && (
                      <div className="submenu">
                        {menu.children!.map(child => (
                          <Link
                            key={child.id}
                            href={child.href}
                            className={`submenu-item ${pathname === child.href ? 'active' : ''}`}
                          >
                            {child.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <Link
                    href={menu.href}
                    className={`menu-item ${active ? 'active' : ''}`}
                  >
                    <Icon className="menu-icon" size={20} />
                    {sidebarOpen && <span className="menu-label">{menu.label}</span>}
                  </Link>
                )}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <Link href="/api/auth/signout" className="menu-item logout">
            <LogOut className="menu-icon" size={20} />
            {sidebarOpen && <span className="menu-label">Sign Out</span>}
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <div className={`admin-main ${sidebarOpen ? '' : 'sidebar-collapsed'}`}>
        {/* Header */}
        <header className="admin-header">
          <div className="header-left">
            <button
              className="mobile-menu-toggle"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <Menu size={24} />
            </button>
          </div>
          <div className="header-right">
            <button className="header-icon-btn">
              <Bell size={20} />
            </button>
            <div className="user-menu">
              <span className="user-name">{session?.user?.name || 'Admin'}</span>
              <img
                src={session?.user?.image || '/default-avatar.png'}
                alt="User"
                className="user-avatar"
              />
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="admin-content">
          {children}
        </main>
      </div>

      <style jsx>{`
        .admin-layout {
          display: flex;
          min-height: 100vh;
          background: var(--admin-bg, #f8fafc);
        }

        .admin-sidebar {
          width: var(--admin-sidebar-width, 260px);
          background: var(--admin-sidebar-bg, #1e293b);
          color: var(--admin-sidebar-text, #94a3b8);
          display: flex;
          flex-direction: column;
          position: fixed;
          top: 0;
          left: 0;
          height: 100vh;
          z-index: 50;
          transition: width 0.2s ease;
        }

        .admin-sidebar.collapsed {
          width: var(--admin-sidebar-collapsed-width, 64px);
        }

        .sidebar-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 1rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }

        .sidebar-logo {
          font-size: 1.25rem;
          font-weight: 700;
          color: white;
          text-decoration: none;
        }

        .sidebar-toggle {
          background: transparent;
          border: none;
          color: var(--admin-sidebar-text);
          cursor: pointer;
          padding: 0.25rem;
        }

        .sidebar-nav {
          flex: 1;
          padding: 1rem 0;
          overflow-y: auto;
        }

        .menu-group {
          margin-bottom: 0.25rem;
        }

        .menu-item {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.75rem 1rem;
          color: var(--admin-sidebar-text);
          text-decoration: none;
          width: 100%;
          background: transparent;
          border: none;
          cursor: pointer;
          font-size: 0.875rem;
          transition: all 0.15s ease;
        }

        .menu-item:hover {
          background: rgba(255, 255, 255, 0.05);
          color: white;
        }

        .menu-item.active {
          background: rgba(59, 130, 246, 0.2);
          color: var(--admin-sidebar-active, #3b82f6);
          border-left: 3px solid var(--admin-sidebar-active, #3b82f6);
        }

        .menu-chevron {
          margin-left: auto;
          transition: transform 0.2s ease;
        }

        .menu-chevron.expanded {
          transform: rotate(180deg);
        }

        .submenu {
          padding-left: 2.75rem;
        }

        .submenu-item {
          display: block;
          padding: 0.5rem 1rem;
          color: var(--admin-sidebar-text);
          text-decoration: none;
          font-size: 0.8125rem;
        }

        .submenu-item:hover {
          color: white;
        }

        .submenu-item.active {
          color: var(--admin-sidebar-active, #3b82f6);
        }

        .sidebar-footer {
          padding: 1rem;
          border-top: 1px solid rgba(255, 255, 255, 0.1);
        }

        .logout:hover {
          color: #ef4444;
        }

        .admin-main {
          flex: 1;
          margin-left: var(--admin-sidebar-width, 260px);
          transition: margin-left 0.2s ease;
        }

        .admin-main.sidebar-collapsed {
          margin-left: var(--admin-sidebar-collapsed-width, 64px);
        }

        .admin-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          height: var(--admin-header-height, 64px);
          padding: 0 1.5rem;
          background: var(--admin-card-bg, white);
          border-bottom: 1px solid var(--admin-border, #e2e8f0);
          position: sticky;
          top: 0;
          z-index: 40;
        }

        .header-right {
          display: flex;
          align-items: center;
          gap: 1rem;
        }

        .header-icon-btn {
          background: transparent;
          border: none;
          color: #64748b;
          cursor: pointer;
          padding: 0.5rem;
          border-radius: 0.375rem;
        }

        .header-icon-btn:hover {
          background: #f1f5f9;
        }

        .user-menu {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .user-name {
          font-size: 0.875rem;
          color: #334155;
        }

        .user-avatar {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          object-fit: cover;
        }

        .mobile-menu-toggle {
          display: none;
          background: transparent;
          border: none;
          cursor: pointer;
        }

        .admin-content {
          padding: 1.5rem;
        }

        .admin-loading,
        .admin-unauthorized {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          text-align: center;
        }

        .loading-spinner {
          width: 40px;
          height: 40px;
          border: 3px solid #e2e8f0;
          border-top-color: #3b82f6;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @media (max-width: 768px) {
          .admin-sidebar {
            transform: translateX(-100%);
          }

          .admin-sidebar.open {
            transform: translateX(0);
          }

          .admin-main {
            margin-left: 0;
          }

          .mobile-menu-toggle {
            display: block;
          }
        }
      `}</style>
    </div>
  );
}
