import { computed, useState } from '#imports';
import { authEndpoint } from '@/lib/auth/runtime-endpoints';

interface User {
  id: string;
  email: string;
  name: string | null;
}

export function useAuth() {
  const user = useState<User | null>('auth-user', () => null);
  const isLoading = useState<boolean>('auth-loading', () => false);

  const fetchUser = async () => {
    isLoading.value = true;
    try {
      const data = await $fetch<{ user: User }>(authEndpoint('me'));
      user.value = data.user;
    } catch {
      user.value = null;
    } finally {
      isLoading.value = false;
    }
  };

  const login = async (email: string, password: string) => {
    const data = await $fetch<{ user: User }>(authEndpoint('login'), {
      method: 'POST',
      body: { email, password }
    });
    user.value = data.user;
    await navigateTo('/dashboard');
  };

  const register = async (email: string, password: string, name?: string) => {
    const data = await $fetch<{ user: User }>(authEndpoint('register'), {
      method: 'POST',
      body: { email, password, name }
    });
    user.value = data.user;
    await navigateTo('/dashboard');
  };

  const logout = async () => {
    await $fetch(authEndpoint('logout'), { method: 'POST' });
    user.value = null;
    await navigateTo('/login');
  };

  const refresh = async () => {
    try {
      const data = await $fetch<{ user: User }>(authEndpoint('refresh'), { method: 'POST' });
      user.value = data.user;
    } catch {
      user.value = null;
    }
  };

  return {
    user: computed(() => user.value),
    isLoading: computed(() => isLoading.value),
    login,
    register,
    logout,
    refresh,
    fetchUser
  };
}
