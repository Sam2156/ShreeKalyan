import React, { useState } from 'react';
import { resetPasswordRequest } from '../lib/api';

interface Props {
  token: string;
  onDone: () => void;
}

export const ResetPasswordScreen: React.FC<Props> = ({ token, onDone }) => {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await resetPasswordRequest(token, password);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset the password.');
    } finally {
      setBusy(false);
    }
  };

  const input =
    'w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md';

  return (
    <div className="min-h-screen flex items-center justify-center p-gutter-md bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <div className="w-full max-w-md flex flex-col gap-gutter-md">
        <h1 className="font-display text-headline-sm">Set a new password</h1>
        {success ? (
          <>
            <p className="font-body text-body-md">Password updated. You can sign in now.</p>
            <button
              onClick={onDone}
              className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary font-body text-label-md"
            >
              Go to sign in
            </button>
          </>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-gutter-md">
            <input type="password" required autoComplete="new-password" placeholder="New password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            <input type="password" required autoComplete="new-password" placeholder="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
            <p className="font-body text-body-sm opacity-70">
              At least 8 characters with an uppercase letter, a lowercase letter, a number and a special character.
            </p>
            {error && <p role="alert" className="font-body text-body-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary font-body text-label-md disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Save password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
