import { useCallback, useEffect, useState } from 'react';

import {
  apiUpdateMe,
  fetchAdminUsers,
  grantAdmin,
  patchAdminUser,
  type ApiAdminUser,
} from '@/api/auth';
import { useAdminContent } from '../AdminContext';
import { readDemoAccount, updateDemoAccount } from '../auth';
import { showError, showNotice } from '../adminToast';
import { swalConfirm } from '../adminSwal';
import { AdminInput, Field, SaveButton, SectionCard } from '../AdminForms';
import { AdminBadge, AdminButton } from '../AdminUI';

/* =========================================================================
   Account (revision 15).

   Clicking the account card in the sidebar lands here. With the API
   configured everything is real: your own name/email/password, the full
   account list, and granting admin by email — accounts that do not exist
   yet are created as admins with a one-time password shown once, because
   there is no email service to send an invite through.

   Without an API this is the honest demo version: the single local demo
   account can be renamed and re-credentialed in this browser, and the
   page says plainly that granting admin to others needs the API.
   ========================================================================= */

export function AdminAccount({
  email,
  displayName,
  onProfileUpdated,
}: {
  email: string;
  displayName?: string;
  onProfileUpdated?: (name: string, email: string) => void;
}) {
  const { backendEnabled } = useAdminContent();
  const [name, setName] = useState(displayName ?? '');
  const [accountEmail, setAccountEmail] = useState(email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setAccountEmail(email);
    setName(displayName ?? '');
  }, [email, displayName]);

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (backendEnabled) {
        const result = await apiUpdateMe({
          displayName: name.trim() || undefined,
          email:
            accountEmail.trim().toLowerCase() !== email.toLowerCase()
              ? accountEmail.trim()
              : undefined,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        });
        onProfileUpdated?.(result.admin.displayName, result.admin.email);
        showNotice('Account updated.');
      } else {
        const result = updateDemoAccount({
          displayName: name,
          email: accountEmail,
          currentPassword,
          newPassword: newPassword || undefined,
        });
        if (!result.ok) {
          showError(result.message);
          return;
        }
        onProfileUpdated?.(result.account.displayName, result.account.email);
        showNotice('Demo account updated in this browser.');
      }
      setCurrentPassword('');
      setNewPassword('');
    } catch (error) {
      showError(error instanceof Error ? error.message : 'Could not update the account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={saveProfile}>
        <SectionCard
          title="Your account"
          description={
            backendEnabled
              ? 'Changes apply to your sign-in everywhere. Email and password changes ask for your current password.'
              : 'Demo mode: this account lives only in this browser. Connect the API to manage real accounts.'
          }
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Name">
              <AdminInput value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Email">
              <AdminInput
                type="email"
                value={accountEmail}
                onChange={(e) => setAccountEmail(e.target.value)}
              />
            </Field>
            <Field
              label="Current password"
              hint={
                backendEnabled
                  ? 'Required to change email or password.'
                  : 'Required for every change in demo mode.'
              }
            >
              <AdminInput
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </Field>
            <Field
              label="New password"
              hint={
                backendEnabled
                  ? 'At least 8 characters. Leave blank to keep.'
                  : 'Leave blank to keep.'
              }
            >
              <AdminInput
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </Field>
          </div>
          <div className="mt-4 flex justify-end">
            <SaveButton saving={busy}>Save account</SaveButton>
          </div>
        </SectionCard>
      </form>

      {backendEnabled ? <AdminUsersSection /> : <DemoNotice />}
    </div>
  );
}

function DemoNotice() {
  const account = readDemoAccount();
  return (
    <SectionCard
      title="Other admins"
      description="Granting admin to other people needs the API, which stores accounts server-side."
    >
      <p className="text-sm text-muted-foreground">
        In demo mode there is one local account ({account.email}). Start the API with{' '}
        <span className="font-mono">npm run backend:dev</span> to manage several admins.
      </p>
    </SectionCard>
  );
}

function AdminUsersSection() {
  const [users, setUsers] = useState<ApiAdminUser[]>([]);
  const [grantEmail, setGrantEmail] = useState('');
  const [grantName, setGrantName] = useState('');
  const [busy, setBusy] = useState(false);
  const [tempPassword, setTempPassword] = useState<{ email: string; password: string } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setUsers(await fetchAdminUsers());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load accounts.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function grant(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setTempPassword(null);
    try {
      const result = await grantAdmin(grantEmail.trim(), grantName.trim() || undefined);
      if (result.created && result.temporaryPassword) {
        setTempPassword({ email: result.user.email, password: result.temporaryPassword });
      } else {
        showNotice(`${result.user.email} is now an admin.`);
      }
      setGrantEmail('');
      setGrantName('');
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not grant admin.');
    } finally {
      setBusy(false);
    }
  }

  function patch(user: ApiAdminUser, patch: { isAdmin?: boolean; isActive?: boolean }) {
    const verb =
      patch.isAdmin === true
        ? `Make ${user.email} an admin?`
        : patch.isAdmin === false
          ? `Remove admin from ${user.email}?`
          : patch.isActive === false
            ? `Deactivate ${user.email}? They will not be able to sign in.`
            : `Reactivate ${user.email}?`;
    swalConfirm({
      title: verb,
      text: 'This is recorded in the audit log.',
      confirmLabel: 'Confirm',
      tone: patch.isActive === false || patch.isAdmin === false ? 'danger' : 'primary',
      onConfirm: () => {
        void (async () => {
          try {
            await patchAdminUser(user.id, patch);
            await load();
          } catch (caught) {
            showError(caught instanceof Error ? caught.message : 'Could not update that account.');
          }
        })();
      },
    });
  }

  return (
    <SectionCard
      title="Accounts and admins"
      description="Students sign in to sync saved runs. Admins can also open this workspace."
    >
      {error ? (
        <p className="mb-3 rounded-app bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <form
        onSubmit={grant}
        className="mb-4 grid gap-3 border-b border-line pb-4 md:grid-cols-[1fr_1fr_auto]"
      >
        <Field label="Email to grant admin">
          <AdminInput
            type="email"
            required
            value={grantEmail}
            onChange={(e) => setGrantEmail(e.target.value)}
            placeholder="person@example.com"
          />
        </Field>
        <Field label="Name (optional)">
          <AdminInput value={grantName} onChange={(e) => setGrantName(e.target.value)} />
        </Field>
        <div className="flex items-end pb-0.5">
          <AdminButton type="submit" variant="primary" disabled={busy}>
            {busy ? 'Granting…' : 'Grant admin'}
          </AdminButton>
        </div>
      </form>

      {tempPassword ? (
        <div className="mb-4 rounded-app border border-warning/40 bg-warning-bg px-3 py-2.5 text-sm text-warning-text">
          <p>
            Created <strong>{tempPassword.email}</strong> as an admin. Hand them this one-time
            password — it will not be shown again:
          </p>
          <p className="mt-1 font-mono text-base font-semibold">{tempPassword.password}</p>
          <AdminButton
            size="sm"
            variant="secondary"
            className="mt-2"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(tempPassword.password);
                showNotice('Copied.');
              } catch {
                showError('Copy failed — select the password and copy it manually.');
              }
            }}
          >
            Copy password
          </AdminButton>
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              <th className="p-2.5">Account</th>
              <th className="p-2.5">Role</th>
              <th className="p-2.5">Status</th>
              <th className="p-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-line">
                <td className="p-2.5">
                  <p className="font-medium">{user.displayName}</p>
                  <p className="text-xs text-muted-foreground">{user.email}</p>
                </td>
                <td className="p-2.5">
                  <AdminBadge tone={user.isAdmin ? 'primary' : 'neutral'}>
                    {user.isAdmin ? 'Admin' : 'Student'}
                  </AdminBadge>
                </td>
                <td className="p-2.5">
                  <AdminBadge tone={user.isActive ? 'success' : 'danger'}>
                    {user.isActive ? 'Active' : 'Inactive'}
                  </AdminBadge>
                </td>
                <td className="p-2.5">
                  <div className="flex justify-end gap-1">
                    {user.isAdmin ? (
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        onClick={() => patch(user, { isAdmin: false })}
                      >
                        Remove admin
                      </AdminButton>
                    ) : (
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        onClick={() => patch(user, { isAdmin: true })}
                      >
                        Make admin
                      </AdminButton>
                    )}
                    {user.isActive ? (
                      <AdminButton
                        size="sm"
                        variant="ghost"
                        onClick={() => patch(user, { isActive: false })}
                      >
                        Deactivate
                      </AdminButton>
                    ) : (
                      <AdminButton
                        size="sm"
                        variant="ghost"
                        onClick={() => patch(user, { isActive: true })}
                      >
                        Reactivate
                      </AdminButton>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {users.length === 0 ? (
          <p className="px-2.5 py-4 text-sm text-muted-foreground">No accounts loaded yet.</p>
        ) : null}
      </div>
    </SectionCard>
  );
}
