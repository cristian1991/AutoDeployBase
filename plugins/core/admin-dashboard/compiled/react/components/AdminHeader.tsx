"use client";
import * as React from "react";
import { useState } from "react";

function AdminHeader(props) {
  const [userMenuOpen, setUserMenuOpen] = useState(() => false);

  function toggleUserMenu() {
    setUserMenuOpen(!userMenuOpen);
  }

  function closeUserMenu() {
    setUserMenuOpen(false);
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
    <header className="admin-header">
      <div className="header-left">
        <button
          className="mobile-menu-toggle"
          onClick={(event) => props.onMenuToggle?.()}
        >
          <span className="menu-icon" />
        </button>
        {props.title ? <h1 className="header-title">{props.title}</h1> : null}
      </div>
      <div className="header-right">
        {props.showNotifications ? (
          <button
            className="header-btn notifications"
            onClick={(event) => props.onNotificationsClick?.()}
          >
            <span className="notification-icon" />
            {props.notificationCount && props.notificationCount > 0 ? (
              <span className="notification-badge">
                {props.notificationCount > 99 ? (
                  <>99+</>
                ) : (
                  <>{props.notificationCount}</>
                )}
              </span>
            ) : null}
          </button>
        ) : null}
        <div className="user-menu-container">
          <button
            className="user-menu-trigger"
            onClick={(event) => toggleUserMenu()}
          >
            {props.userAvatar ? (
              <img
                className="user-avatar"
                src={props.userAvatar}
                alt={props.userName || "User"}
              />
            ) : (
              <span className="user-avatar-placeholder">
                {props.userName ? (
                  <>{props.userName.charAt(0).toUpperCase()}</>
                ) : (
                  <>U</>
                )}
              </span>
            )}
            <span className="user-name">{props.userName || "User"}</span>
            <span className="dropdown-arrow" />
          </button>
          {userMenuOpen ? (
            <div className="user-dropdown">
              <div className="dropdown-header">
                <span className="dropdown-name">{props.userName}</span>
                {props.userEmail ? (
                  <span className="dropdown-email">{props.userEmail}</span>
                ) : null}
              </div>
              <div className="dropdown-divider" />
              <button
                className="dropdown-item"
                onClick={(event) => handleProfileClick()}
              >
                <span className="dropdown-icon icon-profile" />
                Profile
              </button>
              <button
                className="dropdown-item"
                onClick={(event) => handleSignOut()}
              >
                <span className="dropdown-icon icon-logout" />
                Sign Out
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}

export default AdminHeader;
