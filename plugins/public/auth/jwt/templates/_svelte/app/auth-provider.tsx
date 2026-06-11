// @ts-nocheck
import { writable } from 'svelte/store';
import { authEndpoint } from '../lib/auth/runtime-endpoints';

export const user = writable(null);
export const isLoading = writable(true);

async function getJsonOrThrow(response: Response) {
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

export async function fetchUser() {
  try {
    const response = await fetch(authEndpoint('me'));
    const data = await response.json();
    user.set(response.ok ? data.user : null);
  } catch {
    user.set(null);
  } finally {
    isLoading.set(false);
  }
}

export async function login(email: string, password: string) {
  const response = await fetch(authEndpoint('login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await getJsonOrThrow(response);
  user.set(data.user);
  return data.user;
}

export async function register(email: string, password: string, name?: string) {
  const response = await fetch(authEndpoint('register'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, name })
  });
  const data = await getJsonOrThrow(response);
  user.set(data.user);
  return data.user;
}

export async function logout() {
  await fetch(authEndpoint('logout'), { method: 'POST' });
  user.set(null);
}

export async function refresh() {
  try {
    const response = await fetch(authEndpoint('refresh'), { method: 'POST' });
    const data = await response.json();
    user.set(response.ok ? data.user : null);
  } catch {
    user.set(null);
  }
}

export function AuthProvider() {
  return authProvider;
}

const authProvider = {
  user,
  isLoading,
  fetchUser,
  login,
  register,
  logout,
  refresh
};

export default authProvider;
