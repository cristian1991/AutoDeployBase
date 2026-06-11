import { useStore } from '@builder.io/mitosis';

export interface AdminHeaderProps {
  title?: string;
  userName?: string;
  userAvatar?: string;
  userEmail?: string;
  showNotifications?: boolean;
  notificationCount?: number;
  onMenuToggle?: () => void;
  onNotificationsClick?: () => void;
  onProfileClick?: () => void;
  onSignOut?: () => void;
}

export default function AdminHeader(props: AdminHeaderProps) {
  const state = useStore({
    userMenuOpen: false
  });

  function toggleUserMenu() {
    state.userMenuOpen = !state.userMenuOpen;
  }

  function closeUserMenu() {
    state.userMenuOpen = false;
  }

  function handleSignOut() {
    closeUserMenu();
    props.onSignOut?.();
  }

  function handleProfileClick() {
    closeUserMenu();
    props.onProfileClick?.();
  }

  return (
    <header class="admin-header">
      <div class="header-left">
        <button class="mobile-menu-toggle" onClick={() => props.onMenuToggle?.()}>
          <span class="menu-icon" />
        </button>
        {props.title && <h1 class="header-title">{props.title}</h1>}
      </div>

      <div class="header-right">
        {props.showNotifications && (
          <button class="header-btn notifications" onClick={() => props.onNotificationsClick?.()}>
            <span class="notification-icon" />
            {props.notificationCount && props.notificationCount > 0 && (
              <span class="notification-badge">
                {props.notificationCount > 99 ? '99+' : props.notificationCount}
              </span>
            )}
          </button>
        )}

        <div class="user-menu-container">
          <button class="user-menu-trigger" onClick={() => toggleUserMenu()}>
            {props.userAvatar ? (
              <img src={props.userAvatar} alt={props.userName || 'User'} class="user-avatar" />
            ) : (
              <span class="user-avatar-placeholder">
                {props.userName ? props.userName.charAt(0).toUpperCase() : 'U'}
              </span>
            )}
            <span class="user-name">{props.userName || 'User'}</span>
            <span class="dropdown-arrow" />
          </button>

          {state.userMenuOpen && (
            <div class="user-dropdown">
              <div class="dropdown-header">
                <span class="dropdown-name">{props.userName}</span>
                {props.userEmail && <span class="dropdown-email">{props.userEmail}</span>}
              </div>
              <div class="dropdown-divider" />
              <button class="dropdown-item" onClick={() => handleProfileClick()}>
                <span class="dropdown-icon icon-profile" />
                Profile
              </button>
              <button class="dropdown-item" onClick={() => handleSignOut()}>
                <span class="dropdown-icon icon-logout" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
