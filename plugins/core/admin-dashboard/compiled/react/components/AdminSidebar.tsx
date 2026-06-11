"use client";
import * as React from "react";
import { useState } from "react";

function AdminSidebar(props) {
  const [expandedMenus, setExpandedMenus] = useState(() => []);

  function toggleSubmenu(menuId) {
    if (expandedMenus.includes(menuId)) {
      setExpandedMenus(expandedMenus.filter((id) => id !== menuId));
    } else {
      setExpandedMenus([...expandedMenus, menuId]);
    }
  }

  function isExpanded(menuId) {
    return expandedMenus.includes(menuId);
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
    <aside className={`admin-sidebar ${props.collapsed ? "collapsed" : ""}`}>
      <div className="sidebar-header">
        <a
          href="/admin"
          className="sidebar-logo"
          onClick={(event) => handleNavigate("/admin")}
        >
          {props.collapsed ? (
            <span className="logo-icon">A</span>
          ) : (
            <span className="logo-text">{props.logoText || "Admin"}</span>
          )}
        </a>
        <button
          className="sidebar-toggle"
          onClick={(event) => props.onToggle?.()}
        >
          <span
            className={`toggle-icon ${
              props.collapsed ? "icon-expand" : "icon-collapse"
            }`}
          />
        </button>
      </div>
      <nav className="sidebar-nav">
        {getSortedMenus()?.map((menu) => (
          <div className="menu-group" key={menu.id}>
            {menu.children && menu.children.length > 0 ? (
              <>
                <button
                  className={`menu-item ${isActive(menu.href) ? "active" : ""}`}
                  onClick={(event) => toggleSubmenu(menu.id)}
                >
                  <span
                    className={`menu-icon icon-${menu.icon || "default"}`}
                  />
                  {!props.collapsed ? (
                    <>
                      <span className="menu-label">{menu.label}</span>
                      <span
                        className={`menu-chevron ${
                          isExpanded(menu.id) ? "expanded" : ""
                        }`}
                      />
                    </>
                  ) : null}
                </button>
                {!props.collapsed && isExpanded(menu.id) ? (
                  <div className="submenu">
                    {menu.children?.map((child) => (
                      <a
                        key={child.id}
                        href={child.href}
                        className={`submenu-item ${
                          props.currentPath === child.href ? "active" : ""
                        }`}
                        onClick={(event) => handleNavigate(child.href)}
                      >
                        {child.label}
                      </a>
                    ))}
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <a
                  href={menu.href}
                  className={`menu-item ${isActive(menu.href) ? "active" : ""}`}
                  onClick={(event) => handleNavigate(menu.href)}
                >
                  <span
                    className={`menu-icon icon-${menu.icon || "default"}`}
                  />
                  {!props.collapsed ? (
                    <span className="menu-label">{menu.label}</span>
                  ) : null}
                </a>
              </>
            )}
          </div>
        ))}
      </nav>
      <div className="sidebar-footer">
        <a
          href="/api/auth/signout"
          className="menu-item logout"
          onClick={(event) => handleNavigate("/api/auth/signout")}
        >
          <span className="menu-icon icon-logout" />
          {!props.collapsed ? (
            <span className="menu-label">Sign Out</span>
          ) : null}
        </a>
      </div>
    </aside>
  );
}

export default AdminSidebar;
