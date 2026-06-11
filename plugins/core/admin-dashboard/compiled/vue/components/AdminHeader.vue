<template>
  <header class="admin-header">
    <div class="header-left">
      <button class="mobile-menu-toggle" @click="onMenuToggle?.()">
        <span class="menu-icon"></span>
      </button>
      <template v-if="title">
        <h1 class="header-title">{{ title }}</h1>
      </template>
    </div>
    <div class="header-right">
      <template v-if="showNotifications">
        <button
          class="header-btn notifications"
          @click="onNotificationsClick?.()"
        >
          <span class="notification-icon"></span>
          <template v-if="notificationCount && notificationCount > 0">
            <span class="notification-badge">
              <template v-if="notificationCount > 99"> 99+ </template>

              <template v-else>
                {{ notificationCount }}
              </template>
            </span>
          </template>
        </button>
      </template>

      <div class="user-menu-container">
        <button class="user-menu-trigger" @click="toggleUserMenu()">
          <template v-if="userAvatar">
            <img
              class="user-avatar"
              :src="userAvatar"
              :alt="userName || 'User'"
            />
          </template>

          <template v-else>
            <span class="user-avatar-placeholder">
              <template v-if="userName">
                {{ userName.charAt(0).toUpperCase() }}
              </template>

              <template v-else> U </template>
            </span>
          </template>
          <span class="user-name">{{ userName || "User" }}</span
          ><span class="dropdown-arrow"></span>
        </button>
        <template v-if="userMenuOpen">
          <div class="user-dropdown">
            <div class="dropdown-header">
              <span class="dropdown-name">{{ userName }}</span>
              <template v-if="userEmail">
                <span class="dropdown-email">{{ userEmail }}</span>
              </template>
            </div>
            <div class="dropdown-divider"></div>
            <button class="dropdown-item" @click="handleProfileClick()">
              <span class="dropdown-icon icon-profile"></span>
              Profile</button
            ><button class="dropdown-item" @click="handleSignOut()">
              <span class="dropdown-icon icon-logout"></span>
              Sign Out
            </button>
          </div>
        </template>
      </div>
    </div>
  </header>
</template>

<script setup>
import { ref } from "vue";

const props = defineProps([
  "onSignOut",
  "onProfileClick",
  "onMenuToggle",
  "title",
  "showNotifications",
  "onNotificationsClick",
  "notificationCount",
  "userAvatar",
  "userName",
  "userEmail",
]);
const userMenuOpen = ref(false);

function toggleUserMenu() {
  userMenuOpen.value = !userMenuOpen.value;
}
function closeUserMenu() {
  userMenuOpen.value = false;
}
function handleSignOut() {
  closeUserMenu();
  props.onSignOut?.();
}
function handleProfileClick() {
  closeUserMenu();
  props.onProfileClick?.();
}
</script>