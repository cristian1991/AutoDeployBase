'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Settings,
  Puzzle,
  ChevronDown,
  ChevronRight,
  Menu,
  X
} from 'lucide-react';

// Icon mapping - add more icons as needed
const iconMap: Record<string, React.ComponentType<{ className?: string; size?: number }>> = {
  LayoutDashboard,
  Users,
  Settings,
  Puzzle
};

export interface MenuItem {
  id: string;
  label: string;
  icon?: string;
  href: string;
  order?: number;
  children?: { id: string; label: string; href: string }[];
}

interface AdminSidebarProps {
  menus?: MenuItem[];
  collapsed?: boolean;
  onToggle?: () => void;
}

export function AdminSidebar({ menus = [], collapsed = false, onToggle }: AdminSidebarProps) {
  const pathname = usePathname();
  const [expandedMenus, setExpandedMenus] = useState<string[]>([]);

  // Default menus if none provided
  const defaultMenus: MenuItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard', href: '/admin', order: 0 },
    { id: 'users', label: 'Users', icon: 'Users', href: '/admin/users', order: 10 },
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
    }
  ];

  const allMenus = menus.length > 0 ? menus : defaultMenus;
  const sortedMenus = [...allMenus].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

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
    <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <Link href="/admin" className="sidebar-logo">
          {!collapsed && <span>Admin</span>}
          {collapsed && <span>A</span>}
        </Link>
        <button className="toggle-btn" onClick={onToggle}>
          {collapsed ? <Menu size={20} /> : <X size={20} />}
        </button>
      </div>

      <nav className="sidebar-nav">
        {sortedMenus.map(menu => {
          const Icon = iconMap[menu.icon || 'LayoutDashboard'] || LayoutDashboard;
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
                    {!collapsed && (
                      <>
                        <span className="menu-label">{menu.label}</span>
                        {isExpanded ? (
                          <ChevronDown className="menu-chevron" size={16} />
                        ) : (
                          <ChevronRight className="menu-chevron" size={16} />
                        )}
                      </>
                    )}
                  </button>
                  {!collapsed && isExpanded && (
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
                  title={collapsed ? menu.label : undefined}
                >
                  <Icon className="menu-icon" size={20} />
                  {!collapsed && <span className="menu-label">{menu.label}</span>}
                </Link>
              )}
            </div>
          );
        })}
      </nav>

      <style jsx>{`
        .admin-sidebar {
          width: 260px;
          height: 100vh;
          background: var(--admin-sidebar-bg, #1e293b);
          color: var(--admin-sidebar-text, #94a3b8);
          display: flex;
          flex-direction: column;
          position: fixed;
          top: 0;
          left: 0;
          z-index: 50;
          transition: width 0.2s ease;
        }

        .admin-sidebar.collapsed {
          width: 64px;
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

        .toggle-btn {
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

        .admin-sidebar.collapsed .menu-item {
          justify-content: center;
          padding: 0.75rem;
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
      `}</style>
    </aside>
  );
}

export default AdminSidebar;
