const SESSION_KEY = 'quakestudio.admin.session';
const DEMO_ACCOUNT_KEY = 'quakestudio.admin.demoAccount.v1';

export type AdminSession = {
  email: string;
  displayName?: string;
  signedInAt: string;
};

export const DEMO_CREDENTIALS = {
  email: 'admin@quakestudio.local',
  password: 'admin123',
} as const;

export type DemoAccount = {
  displayName: string;
  email: string;
  password: string;
};

/**
 * The offline demo account. With no API configured there is no server to
 * store credentials in, so the demo admin can still rename the account,
 * change its email and password — in this browser's storage, which is
 * honestly labelled as demo-only in the Account page.
 */
export function readDemoAccount(): DemoAccount {
  try {
    const raw = window.localStorage.getItem(DEMO_ACCOUNT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoAccount>;
      if (
        typeof parsed.email === 'string' &&
        typeof parsed.password === 'string' &&
        parsed.email.trim()
      ) {
        return {
          displayName:
            typeof parsed.displayName === 'string' && parsed.displayName.trim()
              ? parsed.displayName
              : 'Administrator',
          email: parsed.email,
          password: parsed.password,
        };
      }
    }
  } catch {
    // Fall through to the compiled demo credentials.
  }
  return {
    displayName: 'Administrator',
    email: DEMO_CREDENTIALS.email,
    password: DEMO_CREDENTIALS.password,
  };
}

export function readSession(): AdminSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdminSession>;
    if (typeof parsed.email !== 'string' || typeof parsed.signedInAt !== 'string') return null;
    return parsed as AdminSession;
  } catch {
    return null;
  }
}

export function signIn(email: string, password: string): boolean {
  const account = readDemoAccount();
  if (
    email.trim().toLowerCase() !== account.email.trim().toLowerCase() ||
    password !== account.password
  ) {
    return false;
  }
  const session: AdminSession = {
    email: account.email,
    displayName: account.displayName,
    signedInAt: new Date().toISOString(),
  };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return true;
}

export type UpdateDemoResult = { ok: true; account: DemoAccount } | { ok: false; message: string };

export function updateDemoAccount(input: {
  displayName: string;
  email: string;
  currentPassword: string;
  newPassword?: string;
}): UpdateDemoResult {
  const account = readDemoAccount();
  if (input.currentPassword !== account.password) {
    return { ok: false, message: 'Your current password is not correct.' };
  }
  const email = input.email.trim().toLowerCase();
  if (!email.includes('@')) return { ok: false, message: 'Enter a valid email address.' };
  const next: DemoAccount = {
    displayName: input.displayName.trim() || account.displayName,
    email,
    password: input.newPassword?.trim() ? input.newPassword : account.password,
  };
  window.localStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(next));
  // Keep the live session in step with the renamed account.
  const session = readSession();
  if (session) {
    window.localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ ...session, email: next.email, displayName: next.displayName }),
    );
  }
  return { ok: true, account: next };
}

export function signOut(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore blocked storage; the UI still forgets the session on reload.
  }
}
