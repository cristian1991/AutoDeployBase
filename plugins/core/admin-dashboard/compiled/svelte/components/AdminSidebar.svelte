<script >










    export let currentPath;
export let onNavigate;
export let menus;
export let collapsed;
export let logoText;
export let onToggle;



    function toggleSubmenu(menuId) {
if (expandedMenus.includes(menuId)) {
  expandedMenus = expandedMenus.filter(id => id !== menuId);
} else {
  expandedMenus = [...expandedMenus, menuId];
}
}
function isExpanded(menuId) {
return expandedMenus.includes(menuId);
}
function isActive(href) {
if (!currentPath) return false;
if (href === '/admin') {
  return currentPath === '/admin';
}
return currentPath.startsWith(href);
}
function handleNavigate(href) {
if (onNavigate) {
  onNavigate(href);
}
}
function getDefaultMenus() {
return [{
  id: 'dashboard',
  label: 'Dashboard',
  icon: 'dashboard',
  href: '/admin',
  order: 0
}, {
  id: 'users',
  label: 'Users',
  icon: 'users',
  href: '/admin/users',
  order: 10
}, {
  id: 'plugins',
  label: 'Plugins',
  icon: 'puzzle',
  href: '/admin/plugins',
  order: 80
}, {
  id: 'settings',
  label: 'Settings',
  icon: 'settings',
  href: '/admin/settings',
  order: 100
}];
}
function getSortedMenus() {
const menus = menus && menus.length > 0 ? menus : getDefaultMenus();
return menus.sort((a, b) => (a.order || 999) - (b.order || 999));
}




    let expandedMenus = [];









  </script>

  <aside  class={`admin-sidebar ${collapsed ? 'collapsed' : ''}`} ><div  class="sidebar-header" ><a  href="/admin"  class="sidebar-logo"  on:click="{event => {handleNavigate('/admin')}}" >
{#if collapsed }
<span  class="logo-icon" >A</span>


{:else}
<span  class="logo-text" >{logoText || 'Admin'}</span>

{/if}</a><button  class="sidebar-toggle"  on:click="{event => {onToggle?.()}}" ><span  class={`toggle-icon ${collapsed ? 'icon-expand' : 'icon-collapse'}`} ></span></button></div><nav  class="sidebar-nav" >
{#each getSortedMenus() as menu (menu.id)}
<div  class="menu-group" >
{#if menu.children && menu.children.length > 0 }
<button  class={`menu-item ${isActive(menu.href) ? 'active' : ''}`}  on:click="{event => {toggleSubmenu(menu.id)}}" ><span  class={`menu-icon icon-${menu.icon || 'default'}`} ></span>
{#if !collapsed }
<span  class="menu-label" >{menu.label}</span>
<span  class={`menu-chevron ${isExpanded(menu.id) ? 'expanded' : ''}`} ></span>


{/if}</button>

{#if !collapsed && isExpanded(menu.id) }
<div  class="submenu" >
{#each menu.children as child (child.id)}
<a  href={child.href}  class={`submenu-item ${currentPath === child.href ? 'active' : ''}`}  on:click="{event => {handleNavigate(child.href)}}" >{child.label}</a>
{/each}
</div>


{/if}


{:else}
<a  href={menu.href}  class={`menu-item ${isActive(menu.href) ? 'active' : ''}`}  on:click="{event => {handleNavigate(menu.href)}}" ><span  class={`menu-icon icon-${menu.icon || 'default'}`} ></span>
{#if !collapsed }
<span  class="menu-label" >{menu.label}</span>


{/if}</a>

{/if}</div>
{/each}
</nav><div  class="sidebar-footer" ><a  href="/api/auth/signout"  class="menu-item logout"  on:click="{event => {handleNavigate('/api/auth/signout')}}" ><span  class="menu-icon icon-logout" ></span>
{#if !collapsed }
<span  class="menu-label" >Sign Out</span>


{/if}</a></div></aside>