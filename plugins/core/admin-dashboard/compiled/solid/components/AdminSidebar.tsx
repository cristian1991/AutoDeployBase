import { Show, For, createSignal, createMemo } from "solid-js";

function AdminSidebar(props) {
  const [expandedMenus, setExpandedMenus] = createSignal([]);

  function toggleSubmenu(menuId) {
    if (expandedMenus().includes(menuId)) {
      setExpandedMenus(expandedMenus().filter((id) => id !== menuId));
    } else {
      setExpandedMenus([...expandedMenus(), menuId]);
    }
  }

  function isExpanded(menuId) {
    return expandedMenus().includes(menuId);
  }

  function isActive(href) {
    if (!props.currentPath) return false;
    if (href === "/admin") {
      return props.currentPath === "/admin";
    }
    return props.currentPath.startsWith(href);
  }

  function handleNavigate(href) {
    if (props.onNavigate) {
      props.onNavigate(href);
    }
  }

  function getDefaultMenus() {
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
  }

  function getSortedMenus() {
    const menus =
      props.menus && props.menus.length > 0 ? props.menus : getDefaultMenus();
    return menus.sort((a, b) => (a.order || 999) - (b.order || 999));
  }

  return (
    <>
      <aside class={`admin-sidebar ${props.collapsed ? "collapsed" : ""}`}>
        <div class="sidebar-header">
          <a
            class="sidebar-logo"
            href="/admin"
            onClick={(event) => handleNavigate("/admin")}
          >
            <Show
              fallback={
                <span class="logo-text">{props.logoText || "Admin"}</span>
              }
              when={props.collapsed}
            >
              <span class="logo-icon">A</span>
            </Show>
          </a>
          <button
            class="sidebar-toggle"
            onClick={(event) => props.onToggle?.()}
          >
            <span
              class={`toggle-icon ${
                props.collapsed ? "icon-expand" : "icon-collapse"
              }`}
            ></span>
          </button>
        </div>
        <nav class="sidebar-nav">
          <For each={getSortedMenus()}>
            {(menu, _index) => {
              const index = _index();
              return (
                <div class="menu-group" key={menu.id}>
                  <Show
                    fallback={
                      <a
                        class={`menu-item ${
                          isActive(menu.href) ? "active" : ""
                        }`}
                        href={menu.href}
                        onClick={(event) => handleNavigate(menu.href)}
                      >
                        <span
                          class={`menu-icon icon-${menu.icon || "default"}`}
                        ></span>
                        <Show when={!props.collapsed}>
                          <span class="menu-label">{menu.label}</span>
                        </Show>
                      </a>
                    }
                    when={menu.children && menu.children.length > 0}
                  >
                    <>
                      <button
                        class={`menu-item ${
                          isActive(menu.href) ? "active" : ""
                        }`}
                        onClick={(event) => toggleSubmenu(menu.id)}
                      >
                        <span
                          class={`menu-icon icon-${menu.icon || "default"}`}
                        ></span>
                        <Show when={!props.collapsed}>
                          <>
                            <span class="menu-label">{menu.label}</span>
                            <span
                              class={`menu-chevron ${
                                isExpanded(menu.id) ? "expanded" : ""
                              }`}
                            ></span>
                          </>
                        </Show>
                      </button>
                      <Show when={!props.collapsed && isExpanded(menu.id)}>
                        <div class="submenu">
                          <For each={menu.children}>
                            {(child, _index) => {
                              const index = _index();
                              return (
                                <a
                                  class={`submenu-item ${
                                    props.currentPath === child.href
                                      ? "active"
                                      : ""
                                  }`}
                                  key={child.id}
                                  href={child.href}
                                  onClick={(event) =>
                                    handleNavigate(child.href)
                                  }
                                >
                                  {child.label}
                                </a>
                              );
                            }}
                          </For>
                        </div>
                      </Show>
                    </>
                  </Show>
                </div>
              );
            }}
          </For>
        </nav>
        <div class="sidebar-footer">
          <a
            class="menu-item logout"
            href="/api/auth/signout"
            onClick={(event) => handleNavigate("/api/auth/signout")}
          >
            <span class="menu-icon icon-logout"></span>
            <Show when={!props.collapsed}>
              <span class="menu-label">Sign Out</span>
            </Show>
          </a>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
