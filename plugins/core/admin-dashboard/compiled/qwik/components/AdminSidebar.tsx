import { $, Fragment, component$, h, useStore } from "@builder.io/qwik";

export const toggleSubmenu = function toggleSubmenu(props, state, menuId) {
  if (state.expandedMenus.includes(menuId)) {
    state.expandedMenus = state.expandedMenus.filter((id) => id !== menuId);
  } else {
    state.expandedMenus = [...state.expandedMenus, menuId];
  }
};
export const isExpanded = function isExpanded(props, state, menuId) {
  return state.expandedMenus.includes(menuId);
};
export const isActive = function isActive(props, state, href) {
  if (!props.currentPath) return false;
  if (href === "/admin") {
    return props.currentPath === "/admin";
  }
  return props.currentPath.startsWith(href);
};
export const handleNavigate = function handleNavigate(props, state, href) {
  if (props.onNavigate) {
    props.onNavigate(href);
  }
};
export const getDefaultMenus = function getDefaultMenus(props, state) {
  return [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: "dashboard",
      href: "/admin",
      order: 0,
    },
    {
      id: "users",
      label: "Users",
      icon: "users",
      href: "/admin/users",
      order: 10,
    },
    {
      id: "plugins",
      label: "Plugins",
      icon: "puzzle",
      href: "/admin/plugins",
      order: 80,
    },
    {
      id: "settings",
      label: "Settings",
      icon: "settings",
      href: "/admin/settings",
      order: 100,
    },
  ];
};
export const getSortedMenus = function getSortedMenus(props, state) {
  const menus =
    props.menus && props.menus.length > 0
      ? props.menus
      : state.getDefaultMenus();
  return menus.sort((a, b) => (a.order || 999) - (b.order || 999));
};
export const AdminSidebar = component$((props) => {
  const state = useStore({ expandedMenus: [] });

  return (
    <aside class={`admin-sidebar ${props.collapsed ? "collapsed" : ""}`}>
      <div class="sidebar-header">
        <a
          href="/admin"
          class="sidebar-logo"
          onClick$={$((event) => state.handleNavigate("/admin"))}
        >
          {props.collapsed ? (
            <span class="logo-icon">A</span>
          ) : (
            <span class="logo-text">{props.logoText || "Admin"}</span>
          )}
        </a>
        <button
          class="sidebar-toggle"
          onClick$={$((event) => props.onToggle?.())}
        >
          <span
            class={`toggle-icon ${
              props.collapsed ? "icon-expand" : "icon-collapse"
            }`}
          ></span>
        </button>
      </div>
      <nav class="sidebar-nav">
        {(state.getSortedMenus() || []).map((menu) => {
          return (
            <div class="menu-group" key={menu.id}>
              {menu.children && menu.children.length > 0 ? (
                <Fragment>
                  <button
                    class={`menu-item ${
                      state.isActive(menu.href) ? "active" : ""
                    }`}
                    onClick$={$((event) => state.toggleSubmenu(menu.id))}
                  >
                    <span
                      class={`menu-icon icon-${menu.icon || "default"}`}
                    ></span>
                    {!props.collapsed ? (
                      <Fragment>
                        <span class="menu-label">{menu.label}</span>
                        <span
                          class={`menu-chevron ${
                            state.isExpanded(menu.id) ? "expanded" : ""
                          }`}
                        ></span>
                      </Fragment>
                    ) : null}
                  </button>
                  {!props.collapsed && state.isExpanded(menu.id) ? (
                    <div class="submenu">
                      {(menu.children || []).map((child) => {
                        return (
                          <a
                            key={child.id}
                            href={child.href}
                            class={`submenu-item ${
                              props.currentPath === child.href ? "active" : ""
                            }`}
                            onClick$={$((event) =>
                              state.handleNavigate(child.href)
                            )}
                          >
                            {child.label}
                          </a>
                        );
                      })}
                    </div>
                  ) : null}
                </Fragment>
              ) : (
                <a
                  href={menu.href}
                  class={`menu-item ${
                    state.isActive(menu.href) ? "active" : ""
                  }`}
                  onClick$={$((event) => state.handleNavigate(menu.href))}
                >
                  <span
                    class={`menu-icon icon-${menu.icon || "default"}`}
                  ></span>
                  {!props.collapsed ? (
                    <span class="menu-label">{menu.label}</span>
                  ) : null}
                </a>
              )}
            </div>
          );
        })}
      </nav>
      <div class="sidebar-footer">
        <a
          href="/api/auth/signout"
          class="menu-item logout"
          onClick$={$((event) => state.handleNavigate("/api/auth/signout"))}
        >
          <span class="menu-icon icon-logout"></span>
          {!props.collapsed ? <span class="menu-label">Sign Out</span> : null}
        </a>
      </div>
    </aside>
  );
});

export default AdminSidebar;
