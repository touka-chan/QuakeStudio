import { ApiError, apiFetch } from './client';

export type ApiUser = {
  id?: string;
  email: string;
  displayName: string;
  isAdmin?: boolean;
};

/** Kept as `admin` on the wire for compatibility with the original API. */
export type ApiLogin = {
  admin: ApiUser;
  expiresAt: string;
};

export type ApiAdminUser = {
  id: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
  isActive: boolean;
  createdAt?: string | null;
  lastLoginAt?: string | null;
};

export async function apiLogin(email: string, password: string): Promise<ApiLogin> {
  return apiFetch<ApiLogin>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function apiRegister(
  email: string,
  password: string,
  displayName?: string,
): Promise<ApiLogin> {
  return apiFetch<ApiLogin>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, displayName }),
  });
}

export async function apiMe(): Promise<ApiLogin | null> {
  try {
    return await apiFetch<ApiLogin>('/auth/me');
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function apiUpdateMe(input: {
  displayName?: string;
  email?: string;
  currentPassword?: string;
  newPassword?: string;
}): Promise<ApiLogin> {
  return apiFetch<ApiLogin>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function apiLogout(): Promise<void> {
  await apiFetch<void>('/auth/logout', { method: 'POST' });
}

export async function fetchAdminUsers(): Promise<ApiAdminUser[]> {
  const result = await apiFetch<{ items: ApiAdminUser[] }>('/admin/users');
  return result.items;
}

export async function grantAdmin(email: string, displayName?: string) {
  return apiFetch<{
    user: ApiAdminUser;
    created: boolean;
    temporaryPassword: string | null;
  }>('/admin/grant', {
    method: 'POST',
    body: JSON.stringify({ email, displayName }),
  });
}

export async function patchAdminUser(
  id: string,
  patch: { displayName?: string; isAdmin?: boolean; isActive?: boolean },
): Promise<ApiAdminUser> {
  return apiFetch<ApiAdminUser>(`/admin/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}
