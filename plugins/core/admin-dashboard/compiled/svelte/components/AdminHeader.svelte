<script >










    export let onSignOut;
export let onProfileClick;
export let onMenuToggle;
export let title;
export let showNotifications;
export let onNotificationsClick;
export let notificationCount;
export let userAvatar;
export let userName;
export let userEmail;



    function toggleUserMenu() {
userMenuOpen = !userMenuOpen;
}
function closeUserMenu() {
userMenuOpen = false;
}
function handleSignOut() {
closeUserMenu();
onSignOut?.();
}
function handleProfileClick() {
closeUserMenu();
onProfileClick?.();
}




    let userMenuOpen = false;









  </script>

  <header  class="admin-header" ><div  class="header-left" ><button  class="mobile-menu-toggle"  on:click="{event => {onMenuToggle?.()}}" ><span  class="menu-icon" ></span></button>
{#if title }
<h1  class="header-title" >{title}</h1>


{/if}</div><div  class="header-right" >
{#if showNotifications }
<button  class="header-btn notifications"  on:click="{event => {onNotificationsClick?.()}}" ><span  class="notification-icon" ></span>
{#if notificationCount && notificationCount > 0 }
<span  class="notification-badge" >
{#if notificationCount > 99 }
99+


{:else}
{notificationCount}

{/if}</span>


{/if}</button>


{/if}<div  class="user-menu-container" ><button  class="user-menu-trigger"  on:click="{event => {toggleUserMenu()}}" >
{#if userAvatar }
<img  class="user-avatar"  src={userAvatar}  alt={userName || 'User'}  />


{:else}
<span  class="user-avatar-placeholder" >
{#if userName }
{userName.charAt(0).toUpperCase()}


{:else}
U

{/if}</span>

{/if}<span  class="user-name" >{userName || 'User'}</span><span  class="dropdown-arrow" ></span></button>
{#if userMenuOpen }
<div  class="user-dropdown" ><div  class="dropdown-header" ><span  class="dropdown-name" >{userName}</span>
{#if userEmail }
<span  class="dropdown-email" >{userEmail}</span>


{/if}</div><div  class="dropdown-divider" ></div><button  class="dropdown-item"  on:click="{event => {handleProfileClick()}}" ><span  class="dropdown-icon icon-profile" ></span>
              Profile
            </button><button  class="dropdown-item"  on:click="{event => {handleSignOut()}}" ><span  class="dropdown-icon icon-logout" ></span>
              Sign Out
            </button></div>


{/if}</div></div></header>