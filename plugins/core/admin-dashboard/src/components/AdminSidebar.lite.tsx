import { useStore } from '@builder.io/mitosis';

export interface MenuItem {
  id: string;
  label: string;
  icon?: string;
  href: string;
  order?: number;
  active?: boolean;
  children?: { id: string; label: string; href: string; active?: boolean }[];
}

export interface AdminSidebarProps {
  menus?: MenuItem[];
  collapsed?: boolean;
  logoText?: string;
  currentPath?: string;
  onToggle?: () => void;
  onNavigate?: (href: string) => void;
}

export default function AdminSidebar(props: AdminSidebarProps) {
  const state = useStore({
    expandedMenus: [] as string[]
  });

  function toggleSubmenu(menuId: string) {
    if (state.expandedMenus.includes(menuId)) {
      state.expandedMenus = state.expandedMenus.filter((id: string) => id !== menuId);
    } else {
      state.expandedMenus = [...state.expandedMenus, menuId];
    }
  }

  function isExpanded(menuId: string) {
    return state.expandedMenus.includes(menuId);
  }

  function isActive(href: string) {
    if (!props.currentPath) return false;
    if (href === '/admin') {
      return props.currentPath === '/admin';
    }
    return props.currentPath.startsWith(href);
  }

  function handleNavigate(href: string) {
    if (props.onNavigate) {
      props.onNavigate(href);
    }
  }

  function getDefaultMenus(): MenuItem[] {
    return [
      { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', href: '/admin', order: 0 },
      { id: 'users', label: 'Users', icon: 'users', href: '/admin/users', order: 10 },
      { id: 'plugins', label: 'Plugins', icon: 'puzzle', href: '/admin/plugins', order: 80 },
      { id: 'settings', label: 'Settings', icon: 'settings', href: '/admin/settings', order: 100 }
    ];
  }

  function getSortedMenus() {
    const menus = props.menus && props.menus.length > 0 ? props.menus : getDefaultMenus();
    return menus.sort((a: MenuItem, b: MenuItem) => (a.order || 999) - (b.order || 999));
  }

  return (
    <aside class={`admin-sidebar ${props.collapsed ? 'collapsed' : ''}`}>
      <div class="sidebar-header">
        <a href="/admin" class="sidebar-logo" onClick={() => handleNavigate('/admin')}>
          {props.collapsed ? (
            <span class="logo-icon">A</span>
          ) : (
            <span class="logo-text">{props.logoText || 'Admin'}</span>
          )}
        </a>
        <button class="sidebar-toggle" onClick={() => props.onToggle?.()}>
          <span class={`toggle-icon ${props.collapsed ? 'icon-expand' : 'icon-collapse'}`} />
        </button>
      </div>

      <nav class="sidebar-nav">
        {getSortedMenus().map((menu: MenuItem) => (
          <div key={menu.id} class="menu-group">
            {menu.children && menu.children.length > 0 ? (
              <>
                <button
                  class={`menu-item ${isActive(menu.href) ? 'active' : ''}`}
                  onClick={() => toggleSubmenu(menu.id)}
                >
                  <span class={`menu-icon icon-${menu.icon || 'default'}`} />
                  {!props.collapsed && (
                    <>
                      <span class="menu-label">{menu.label}</span>
                      <span class={`menu-chevron ${isExpanded(menu.id) ? 'expanded' : ''}`} />
                    </>
                  )}
                </button>
                {!props.collapsed && isExpanded(menu.id) && (
                  <div class="submenu">
                    {menu.children.map(child => (
                      <a
                        key={child.id}
                        href={child.href}
                        class={`submenu-item ${props.currentPath === child.href ? 'active' : ''}`}
                        onClick={() => handleNavigate(child.href)}
                      >
                        {child.label}
                      </a>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <a
                href={menu.href}
                class={`menu-item ${isActive(menu.href) ? 'active' : ''}`}
                onClick={() => handleNavigate(menu.href)}
              >
                <span class={`menu-icon icon-${menu.icon || 'default'}`} />
                {!props.collapsed && <span class="menu-label">{menu.label}</span>}
              </a>
            )}
          </div>
        ))}
      </nav>

      <div class="sidebar-footer">
        <a
          href="/api/auth/signout"
          class="menu-item logout"
          onClick={() => handleNavigate('/api/auth/signout')}
        >
          <span class="menu-icon icon-logout" />
          {!props.collapsed && <span class="menu-label">Sign Out</span>}
        </a>
      </div>
    </aside>
  );
}
