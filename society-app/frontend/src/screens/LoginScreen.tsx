import React, { useState } from 'react';
import { forgotPasswordRequest } from '../lib/api';
import { Modal } from '../components/Modal';
import { SocietyCrest } from '../components/SocietyCrest';
import { useSociety } from '../context/SocietyContext';
import { ROLE_EMAILS } from '../data/initialData';
import { UserRole } from '../types';

const ROLES: UserRole[] = ['Society Admin', 'Member', 'Super Admin'];

export const LoginScreen: React.FC = () => {
  const { isDark, toggleTheme, societies, login } = useSociety();

  const [role, setRole] = useState<UserRole>('Society Admin');
  const [society, setSociety] = useState<string>('Shree Kalyan Bungalows Co-op Housing Society');
  const [email, setEmail] = useState<string>(ROLE_EMAILS['Society Admin']);
  const [password, setPassword] = useState<string>(import.meta.env.DEV ? 'Kalyan@2026' : '');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [forgotOpen, setForgotOpen] = useState<boolean>(false);
  const [forgotEmail, setForgotEmail] = useState<string>('');
  const [forgotSent, setForgotSent] = useState<boolean>(false);

  const handleRoleSelect = (nextRole: UserRole) => {
    setRole(nextRole);
    setEmail(ROLE_EMAILS[nextRole]);
    setErrorMessage('');
    if (nextRole === 'Super Admin') {
      setSociety('Platform Super Admin Console');
    } else if (society === 'Platform Super Admin Console') {
      setSociety('Shree Kalyan Bungalows Co-op Housing Society');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Please enter both your email/member ID and password.');
      return;
    }
    setErrorMessage('');
    setIsSubmitting(true);
    try {
      await login(email.trim(), password, role);
      setStatusMessage(`Session verified for ${role}. Entering workspace...`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Sign in failed. Please try again.');
      setStatusMessage('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    try {
      await forgotPasswordRequest(forgotEmail.trim());
    } catch {
      // same message either way, so nobody can probe which emails exist
    }
    setForgotSent(true);
  };

  return (
    <div className="min-h-screen flex flex-col justify-between lg:grid lg:grid-cols-12 bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Mobile Header (< lg) */}
      <header className="lg:hidden flex items-center justify-between p-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <SocietyCrest size="md" className="w-11 h-11" />
          <div>
            <p className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Kalyan SocietyOS
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Shree Kalyan Bungalows
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="inline-flex items-center justify-center w-10 h-10 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors"
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            {isDark ? 'light_mode' : 'dark_mode'}
          </span>
        </button>
      </header>

      {/* Left Institutional Brand & Security Panel (Desktop) */}
      <section className="hidden lg:flex lg:col-span-5 bg-light-primary-container dark:bg-dark-surface-container-lowest text-light-on-primary-container dark:text-dark-on-surface p-gutter-xl flex-col justify-between gap-gutter-xl">
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <SocietyCrest size="lg" className="bg-light-surface-container-lowest p-0.5" />
            <div>
              <p className="font-headline text-title-md text-light-on-primary-container dark:text-dark-on-surface">
                Kalyan SocietyOS
              </p>
              <p className="font-body text-body-sm text-light-inverse-primary dark:text-dark-on-surface-variant">
                Cooperative Housing ERP
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="inline-flex items-center justify-center w-10 h-10 rounded bg-light-primary dark:bg-dark-surface-container text-light-on-primary dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change hover:opacity-90"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
        </div>

        <div className="flex flex-col gap-gutter-lg max-w-md">
          <div className="inline-flex items-center gap-gutter-xs self-start px-3 py-1 rounded-full bg-light-primary dark:bg-dark-surface-container text-light-on-primary dark:text-dark-primary">
            <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
              verified_user
            </span>
            <span className="font-body text-label-sm">Society-Isolated Multi-Tenant Access</span>
          </div>
          <h1 className="font-headline text-display-lg text-light-on-primary-container dark:text-dark-on-surface text-balance">
            Shree Kalyan Bungalows Parivar
          </h1>
          <p className="font-body text-body-lg text-light-inverse-on-surface dark:text-dark-on-surface-variant text-pretty">
            Centralized maintenance billing, double-entry accounting, digital receipts, and resident
            self-service with strict role-based permissions.
          </p>

          <div className="grid grid-cols-2 gap-gutter-md pt-gutter-md border-t border-light-outline dark:border-dark-outline-variant">
            <div>
              <p className="font-headline text-headline-md text-light-on-primary-container dark:text-dark-on-surface tabular-nums">
                128
              </p>
              <p className="font-body text-body-sm text-light-inverse-primary dark:text-dark-on-surface-variant">
                Registered Bungalows
              </p>
            </div>
            <div>
              <p className="font-headline text-headline-md text-light-on-primary-container dark:text-dark-on-surface tabular-nums">
                10 Roles
              </p>
              <p className="font-body text-body-sm text-light-inverse-primary dark:text-dark-on-surface-variant">
                RBAC &amp; Audit Logged
              </p>
            </div>
          </div>
        </div>

        <footer className="flex items-center justify-between gap-gutter-md text-light-inverse-primary dark:text-dark-on-surface-variant">
          <span className="font-mono text-mono-sm">REG. NO: GHB/AMD/2018/4412</span>
          <span className="font-body text-body-sm">JWT + Refresh Rotation</span>
        </footer>
      </section>

      {/* Right Sign-In & Role Access Form */}
      <main className="lg:col-span-7 flex items-center justify-center p-gutter-md lg:p-gutter-xl">
        <div className="w-full max-w-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
          <header className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-display-lg-mobile lg:text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Sign in to your society
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Select your society workspace and authenticate with your verified credentials.
            </p>
          </header>

          {/* Role Quick-Switch Preview */}
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
              Access Role
            </span>
            <div className="grid grid-cols-3 gap-gutter-xs" role="radiogroup" aria-label="Select access role">
              {ROLES.map((item) => {
                const active = role === item;
                return (
                  <button
                    key={item}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleRoleSelect(item)}
                    className={`px-2.5 py-2.5 rounded font-body text-label-sm sm:text-label-md whitespace-nowrap transition-colors duration-state-change ${
                      active
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            {/* Society Workspace Selector */}
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
                Cooperative Society
              </span>
              <select
                value={society}
                onChange={(e) => setSociety(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
              >
                <option value="Shree Kalyan Bungalows Co-op Housing Society">
                  Shree Kalyan Bungalows Co-op Housing Society
                </option>
                {societies
                  .filter((s) => s.name !== 'Shree Kalyan Bungalows Parivar')
                  .map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                <option value="Platform Super Admin Console">Platform Super Admin Console</option>
              </select>
            </label>

            {/* Email / Member ID */}
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
                Registered Email or Member ID
              </span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined absolute left-3 text-light-on-surface-variant dark:text-dark-on-surface-variant text-title-md pointer-events-none"
                  aria-hidden="true"
                >
                  mail
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  inputMode="email"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>
            </label>

            {/* Password with Reveal */}
            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Password
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setForgotEmail(email);
                    setForgotSent(false);
                    setForgotOpen(true);
                  }}
                  className="font-body text-label-md text-light-primary dark:text-dark-primary hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined absolute left-3 text-light-on-surface-variant dark:text-dark-on-surface-variant text-title-md pointer-events-none"
                  aria-hidden="true"
                >
                  lock
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </label>

            {/* MFA Notice for Privileged Roles */}
            {role !== 'Member' && (
              <div className="flex items-start gap-gutter-sm p-3 rounded bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container">
                <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5" aria-hidden="true">
                  security
                </span>
                <p className="font-body text-body-sm">
                  Privileged roles require 2FA verification after sign-in. All login attempts are
                  recorded in the society audit log.
                </p>
              </div>
            )}

            {errorMessage && (
              <div className="p-3 rounded bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  error
                </span>
                <span>{errorMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-primary-container disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                login
              </span>
              <span>{isSubmitting ? 'Verifying Session...' : 'Sign In Securely'}</span>
            </button>
          </form>

          {statusMessage && (
            <div className="p-3 rounded bg-light-success-container text-light-on-success-container font-body text-body-sm flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                check_circle
              </span>
              <span>{statusMessage}</span>
            </div>
          )}

          <footer className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span className="font-body text-body-sm">New resident? Contact Society Secretary</span>
            <span className="font-mono text-mono-sm">TLS 1.3</span>
          </footer>
        </div>
      </main>

      {/* Mobile Footer */}
      <footer className="lg:hidden p-gutter-md text-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <p className="font-mono text-mono-sm">REG: GHB/AMD/2018/4412 · RBAC ENFORCED</p>
      </footer>

      {/* Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset Society Portal Password"
        subtitle="A verified OTP reset link will be dispatched to your registered society email."
      >
        {forgotSent ? (
          <div className="flex flex-col gap-gutter-md">
            <div className="p-gutter-md rounded bg-light-success-container text-light-on-success-container flex items-start gap-gutter-sm">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                mark_email_read
              </span>
              <div>
                <p className="font-body text-title-sm">Reset instructions dispatched</p>
                <p className="font-body text-body-sm mt-0.5">
                  Check <span className="font-mono">{forgotEmail}</span> for a time-limited verification
                  link.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary font-body text-label-md"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleForgotSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-md text-light-on-surface dark:text-dark-on-surface">
                Registered Email
              </span>
              <input
                type="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                required
                placeholder="member@kalyanparivar.org"
                className="w-full px-3.5 py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md"
              />
            </label>
            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-gutter-md py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md"
              >
                Send Reset Link
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
