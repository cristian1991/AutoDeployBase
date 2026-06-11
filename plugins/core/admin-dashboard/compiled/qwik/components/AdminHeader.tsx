import { $, Fragment, component$, h, useStore } from "@builder.io/qwik";

export const toggleUserMenu = function toggleUserMenu(props, state) {
  state.userMenuOpen = !state.userMenuOpen;
};
export const closeUserMenu = function closeUserMenu(props, state) {
  state.userMenuOpen = false;
};
export const handleSignOut = function handleSignOut(props, state) {
  state.closeUserMenu();
  props.onSignOut?.();
};
export const handleProfileClick = function handleProfileClick(props, state) {
  state.closeUserMenu();
  props.onProfileClick?.();
};
export const AdminHeader = component$((props) => {
  const state = useStore({ userMenuOpen: false });

  return (
    <header class="admin-header">
      <div class="header-left">
        <button
          class="mobile-menu-toggle"
          onClick$={$((event) => props.onMenuToggle?.())}
        >
          <span class="menu-icon"></span>
        </button>
        {props.title ? <h1 class="header-title">{props.title}</h1> : null}
      </div>
      <div class="header-right">
        {props.showNotifications ? (
          <button
            class="header-btn notifications"
            onClick$={$((event) => props.onNotificationsClick?.())}
          >
            <span class="notification-icon"></span>
            {props.notificationCount && props.notificationCount > 0 ? (
              <span class="notification-badge">
                {props.notificationCount > 99 ? (
                  <>99+</>
                ) : (
                  <>{props.notificationCount}</>
                )}
              </span>
            ) : null}
          </button>
        ) : null}
        <div class="user-menu-container">
          <button
            class="user-menu-trigger"
            onClick$={$((event) => state.toggleUserMenu())}
          >
            {props.userAvatar ? (
              <img
                class="user-avatar"
                src={props.userAvatar}
                alt={props.userName || "User"}
              />
            ) : (
              <span class="user-avatar-placeholder">
                {props.userName ? (
                  <>{props.userName.charAt(0).toUpperCase()}</>
                ) : (
                  <>U</>
                )}
              </span>
            )}
            <span class="user-name">{props.userName || "User"}</span>
            <span class="dropdown-arrow"></span>
          </button>
          {state.userMenuOpen ? (
            <div class="user-dropdown">
              <div class="dropdown-header">
                <span class="dropdown-name">{props.userName}</span>
                {props.userEmail ? (
                  <span class="dropdown-email">{props.userEmail}</span>
                ) : null}
              </div>
              <div class="dropdown-divider"></div>
              <button
                class="dropdown-item"
                onClick$={$((event) => state.handleProfileClick())}
              >
                <span class="dropdown-icon icon-profile"></span>
                Profile
              </button>
              <button
                class="dropdown-item"
                onClick$={$((event) => state.handleSignOut())}
              >
                <span class="dropdown-icon icon-logout"></span>
                Sign Out
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
});

export default AdminHeader;
