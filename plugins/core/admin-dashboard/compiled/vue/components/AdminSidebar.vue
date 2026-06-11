<template>
  <aside :class="`admin-sidebar ${collapsed ? 'collapsed' : ''}`">
    <div class="sidebar-header">
      <a href="/admin" class="sidebar-logo" @click="handleNavigate('/admin')">
        <template v-if="collapsed">
          <span class="logo-icon">A</span>
        </template>

        <template v-else>
          <span class="logo-text">{{ logoText || "Admin" }}</span>
        </template> </a
      ><button class="sidebar-toggle" @click="onToggle?.()">
        <span
          :class="`toggle-icon ${collapsed ? 'icon-expand' : 'icon-collapse'}`"
        ></span>
      </button>
    </div>
    <nav class="sidebar-nav">
      <template :key="menu.id" v-for="(menu, index) in getSortedMenus()">
        <div class="menu-group">
          <template v-if="menu.children && menu.children.length > 0">
            <button
              :class="`menu-item ${isActive(menu.href) ? 'active' : ''}`"
              @click="toggleSubmenu(menu.id)"
            >
              <span :class="`menu-icon icon-${menu.icon || 'default'}`"></span>
              <template v-if="!collapsed">
                <span class="menu-label">{{ menu.label }}</span>
                <span
                  :class="`menu-chevron ${
                    isExpanded(menu.id) ? 'expanded' : ''
                  }`"
                ></span>
              </template>
            </button>

            <template v-if="!collapsed && isExpanded(menu.id)">
              <div class="submenu">
                <template
                  :key="child.id"
                  v-for="(child, index) in menu.children"
                >
                  <a
                    :href="child.href"
                    :class="`submenu-item ${
                      currentPath === child.href ? 'active' : ''
                    }`"
                    @click="handleNavigate(child.href)"
                    >{{ child.label }}</a
                  >
                </template>
              </div>
            </template>
          </template>

          <template v-else>
            <a
              :href="menu.href"
              :class="`menu-item ${isActive(menu.href) ? 'active' : ''}`"
              @click="handleNavigate(menu.href)"
              ><span :class="`menu-icon icon-${menu.icon || 'default'}`"></span>
              <template v-if="!collapsed">
                <span class="menu-label">{{ menu.label }}</span>
              </template>
            </a>
          </template>
        </div>
      </template>
    </nav>
    <div class="sidebar-footer">
      <a
        href="/api/auth/signout"
        class="menu-item logout"
        @click="handleNavigate('/api/auth/signout')"
        ><span class="menu-icon icon-logout"></span>
        <template v-if="!collapsed">
          <span class="menu-label">Sign Out</span>
        </template>
      </a>
    </div>
  </aside>
</template>

<script setup>
import { ref } from "vue";

const props = defineProps([
  "currentPath",
  "onNavigate",
  "menus",
  "collapsed",
  "logoText",
  "onToggle",
]);
const expandedMenus = ref([]);

function toggleSubmenu(menuId) {
  if (expandedMenus.value.includes(menuId)) {
    expandedMenus.value = expandedMenus.value.filter((id) => id !== menuId);
  } else {
    expandedMenus.value = [...expandedMenus.value, menuId];
  }
}
function isExpanded(menuId) {
  return expandedMenus.value.includes(menuId);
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
</script>