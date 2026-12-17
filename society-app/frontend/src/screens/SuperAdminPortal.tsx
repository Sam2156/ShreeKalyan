import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Modal } from '../components/Modal';
import { SocietyCrest } from '../components/SocietyCrest';
import { useSociety } from '../context/SocietyContext';
import { SuperAdminSection, UserRole } from '../types';

const NAV_ITEMS: { id: SuperAdminSection; label: string; icon: string }[] = [
  { id: 'amount', label: 'Monthly Amount', icon: 'currency_rupee' },
  { id: 'platform', label: 'Platform Overview', icon: 'hub' },
  { id: 'societies', label: 'Registered Societies', icon: 'apartment' },
  { id: 'approvals', label: 'Approvals', icon: 'verified' },
  { id: 'admins', label: 'Society Admins', icon: 'admin_panel_settings' },
  { id: 'audit', label: 'System Audit Logs', icon: 'policy' },
  { id: 'backups', label: 'Backups & Security', icon: 'cloud_done' },
];

export const SuperAdminPortal: React.FC = () => {
  const {
    isDark,
    toggleTheme,
    signOut,
    switchRole,
    societies,
    auditEvents,
    backups,
    securityAlertsCount,
    registerSociety,
    approveSociety,
    toggleSocietyStatus,
    runBackupSnapshot,
    clearSecurityAlerts,
  } = useSociety();

  const [section, setSection] = useState<SuperAdminSection>('amount');
  const [toast, setToast] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [newSoc, setNewSoc] = useState({
    name: '',
    regNo: 'GHB/AMD/2026/0118',
    city: 'Ahmedabad',
    units: 120,
    adminName: '',
    adminEmail: '',
  });

  // Real data: the default monthly amount of every society. Only the Super Admin can change it.
  interface RealSociety {
    _id: string;
    name: string;
    regNo: string;
    maintenanceAmount: number;
    dueDay: number;
    usersCount: number;
  }
  const [realSocieties, setRealSocieties] = useState<RealSociety[]>([]);
  const [amountDraft, setAmountDraft] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState('');

  const loadRealSocieties = async () => {
    try {
      const r = await api<{ societies: RealSociety[] }>('/platform/societies');
      setRealSocieties(r.societies);
      setAmountDraft(Object.fromEntries(r.societies.map((s) => [s._id, String(s.maintenanceAmount)])));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load societies');
    }
  };

  const saveAmount = async (s: RealSociety) => {
    const value = Number(amountDraft[s._id]);
    if (!Number.isFinite(value) || value < 0) {
      showToast('Enter a valid amount.');
      return;
    }
    setSavingId(s._id);
    try {
      await api(`/platform/societies/${s._id}/settings`, { method: 'PATCH', body: JSON.stringify({ maintenanceAmount: value }) });
      showToast(`Monthly amount for ${s.name} is now ₹${value.toLocaleString('en-IN')}. It applies to new bills.`);
      await loadRealSocieties();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setSavingId('');
    }
  };

  useEffect(() => {
    if (section === 'amount') void loadRealSocieties();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

  const pendingApprovals = societies.filter((s) => s.status === 'Pending KYC');
  const activeCount = 11 + societies.filter((s) => s.status === 'Active').length;
  const totalSocietiesCount = 13 + societies.length; // 18 initially
  const totalMembersCount = 2689 + societies.reduce((sum, s) => sum + s.membersCount, 0); // 4,820 initially
  const totalUnitsCount = 978 + societies.reduce((sum, s) => sum + s.units, 0); // 1,640 initially
  const totalVolumeLakhs = (
    43.42 + societies.reduce((sum, s) => sum + s.monthlyVolumeLakhs, 0)
  ).toFixed(1); // 68.4L initially

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSoc.name.trim() || !newSoc.adminName.trim()) return;
    registerSociety({
      ...newSoc,
      units: Number(newSoc.units),
    });
    setRegisterOpen(false);
    setNewSoc({
      name: '',
      regNo: 'GHB/AMD/2026/0119',
      city: 'Ahmedabad',
      units: 120,
      adminName: '',
      adminEmail: '',
    });
    showToast(`Registered ${newSoc.name} into tenant onboarding queue.`);
  };

  const statusPill = (status: string) => {
    if (status === 'Active') return 'bg-light-success-container text-light-on-success-container';
    if (status === 'Pending KYC') return 'bg-light-warning-container text-light-on-warning-container';
    return 'bg-light-error-container text-light-on-error-container';
  };

  return (
    <div className="min-h-screen flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Super Admin Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-r border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex-col justify-between gap-gutter-lg min-h-screen sticky top-0 h-screen overflow-y-auto">
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex items-center gap-gutter-sm px-2 py-1">
            <div className="w-10 h-10 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-md shrink-0">
              KS
            </div>
            <div className="min-w-0">
              <p className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                Kalyan SocietyOS
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                Platform Governance
              </p>
            </div>
          </div>

          <nav aria-label="Super Admin Navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full flex items-center justify-between gap-gutter-sm px-3 py-2.5 rounded font-body text-label-lg whitespace-nowrap transition-colors duration-state-change ${
                    active
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <span className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'approvals' && pendingApprovals.length > 0 && (
                    <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-light-secondary text-light-on-secondary font-body text-label-sm tabular-nums">
                      {pendingApprovals.length + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <div className="p-3 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded-full bg-light-secondary text-light-on-secondary flex items-center justify-center font-headline text-title-sm shrink-0">
              SA
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-body text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                Vikram Parekh
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                Super Admin · MFA
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-1 px-1">
            <button
              type="button"
              onClick={signOut}
              title="Sign out"
              aria-label="Sign out"
              className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant hover:text-light-secondary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                logout
              </span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Platform Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 min-h-14 lg:min-h-16 py-2 px-gutter-md lg:px-gutter-lg bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-lowest/90 backdrop-blur-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm lg:gap-gutter-md">
            <div className="lg:hidden w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-label-lg">
              KS
            </div>
            <h1 className="font-headline text-title-md lg:text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {section === 'platform'
                ? 'Super Admin Platform View'
                : NAV_ITEMS.find((n) => n.id === section)?.label}
            </h1>
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-success-container text-light-on-success-container font-body text-label-sm">
              All Tenants Isolated
            </span>
          </div>

          <div className="flex items-center gap-gutter-xs lg:gap-gutter-sm">

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex items-center justify-center w-9 h-9 lg:w-10 lg:h-10 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low"
            >
              <span className="material-symbols-outlined text-title-md lg:text-title-lg" aria-hidden="true">
                {isDark ? 'light_mode' : 'dark_mode'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setRegisterOpen(true)}
              className="hidden sm:inline-flex items-center gap-gutter-sm px-gutter-md py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                add_business
              </span>
              <span>Register New Society</span>
            </button>

            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                logout
              </span>
            </button>
          </div>
        </header>

        {toast && (
          <div className="mx-gutter-md lg:mx-gutter-lg mt-gutter-md p-3 rounded bg-light-success-container text-light-on-success-container font-body text-body-sm flex items-center justify-between">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                check_circle
              </span>
              <span>{toast}</span>
            </div>
            <button type="button" onClick={() => setToast('')} className="text-label-sm underline">
              Dismiss
            </button>
          </div>
        )}

        <main className="p-gutter-md lg:p-gutter-lg pb-24 lg:pb-gutter-lg flex flex-col gap-gutter-md lg:gap-gutter-lg">
          {section === 'amount' && (
            <section className="flex flex-col gap-gutter-md">
              <div>
                <h2 className="font-headline text-title-lg">Default Monthly Amount</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Only you can change this. The new amount is used for bills made from now on. Bills already made keep their old amount.
                </p>
              </div>
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                <table className="w-full text-left font-body text-body-md">
                  <thead className="bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <tr>
                      <th className="px-gutter-md py-3 text-label-md">Society</th>
                      <th className="px-gutter-md py-3 text-label-md">Reg. No</th>
                      <th className="px-gutter-md py-3 text-label-md">Monthly amount (₹)</th>
                      <th className="px-gutter-md py-3 text-label-md text-right">Save</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {realSocieties.map((s) => (
                      <tr key={s._id}>
                        <td className="px-gutter-md py-3 font-medium">{s.name}</td>
                        <td className="px-gutter-md py-3">{s.regNo}</td>
                        <td className="px-gutter-md py-3">
                          <input
                            type="number"
                            min={0}
                            value={amountDraft[s._id] ?? ''}
                            onChange={(e) => setAmountDraft({ ...amountDraft, [s._id]: e.target.value })}
                            className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant w-32"
                          />
                        </td>
                        <td className="px-gutter-md py-3 text-right">
                          <button
                            type="button"
                            disabled={savingId === s._id || Number(amountDraft[s._id]) === s.maintenanceAmount}
                            onClick={() => void saveAmount(s)}
                            className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md disabled:opacity-60"
                          >
                            Save
                          </button>
                        </td>
                      </tr>
                    ))}
                    {realSocieties.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-gutter-md py-6 text-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          No societies yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {section === 'platform' && (
            <>
              <button
                type="button"
                onClick={() => setRegisterOpen(true)}
                className="sm:hidden w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  add_business
                </span>
                <span>Register New Society</span>
              </button>

              {/* Platform KPI Row */}
              <section className="grid grid-cols-2 xl:grid-cols-4 gap-gutter-sm lg:gap-gutter-md items-stretch">
                <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
                  <header className="flex items-center justify-between">
                    <h2 className="font-body text-label-sm lg:text-title-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Total Societies
                    </h2>
                    <span
                      className="hidden sm:inline material-symbols-outlined text-light-primary dark:text-dark-primary text-title-lg"
                      aria-hidden="true"
                    >
                      apartment
                    </span>
                  </header>
                  <div>
                    <p className="font-headline text-headline-sm lg:text-headline-lg tabular-nums">
                      {totalSocietiesCount}
                    </p>
                    <p className="font-body text-body-sm text-light-success dark:text-dark-success mt-1">
                      {activeCount} active · {pendingApprovals.length} pending approval
                    </p>
                  </div>
                </article>

                <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
                  <header className="flex items-center justify-between">
                    <h2 className="font-body text-label-sm lg:text-title-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Total Registered Members
                    </h2>
                    <span
                      className="hidden sm:inline material-symbols-outlined text-light-tertiary dark:text-dark-tertiary text-title-lg"
                      aria-hidden="true"
                    >
                      groups
                    </span>
                  </header>
                  <div>
                    <p className="font-headline text-headline-sm lg:text-headline-lg tabular-nums">
                      {totalMembersCount.toLocaleString('en-IN')}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                      Across {totalUnitsCount.toLocaleString('en-IN')} flats &amp; bungalows
                    </p>
                  </div>
                </article>

                <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
                  <header className="flex items-center justify-between">
                    <h2 className="font-body text-label-sm lg:text-title-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Platform Volume (Dec)
                    </h2>
                    <span
                      className="hidden sm:inline material-symbols-outlined text-light-success dark:text-dark-success text-title-lg"
                      aria-hidden="true"
                    >
                      currency_rupee
                    </span>
                  </header>
                  <div>
                    <p className="font-headline text-headline-sm lg:text-headline-lg tabular-nums">
                      ₹{totalVolumeLakhs}L
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                      0 duplicate payment incidents
                    </p>
                  </div>
                </article>

                <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
                  <header className="flex items-center justify-between">
                    <h2 className="font-body text-label-sm lg:text-title-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Security &amp; Alerts
                    </h2>
                    <span
                      className="hidden sm:inline material-symbols-outlined text-light-secondary dark:text-dark-secondary text-title-lg"
                      aria-hidden="true"
                    >
                      shield
                    </span>
                  </header>
                  <div>
                    <p className="font-headline text-headline-sm lg:text-headline-lg tabular-nums">
                      {securityAlertsCount} {securityAlertsCount === 1 ? 'Alert' : 'Alerts'}
                    </p>
                    <p className="font-body text-body-sm text-light-warning dark:text-dark-warning mt-1">
                      {securityAlertsCount > 0
                        ? 'Rate-limit triggered on 1 IP'
                        : 'All gateways nominal'}
                    </p>
                  </div>
                </article>
              </section>

              {/* Registered Societies Table + Audit Feed */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
                <div className="xl:col-span-8 flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between">
                    <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                      Registered Cooperative Societies
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('societies')}
                      className="text-label-md text-light-primary dark:text-dark-primary hover:underline"
                    >
                      Manage All
                    </button>
                  </div>
                  <div className="w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                        <tr>
                          <th scope="col" className="px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Society
                          </th>
                          <th scope="col" className="px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Reg. No
                          </th>
                          <th scope="col" className="px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                            Units
                          </th>
                          <th scope="col" className="px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                        {societies.slice(0, 4).map((s) => (
                          <tr key={s.id}>
                            <td className="px-gutter-md py-3">
                              <div className="flex items-center gap-gutter-sm">
                                {s.hasCrest && <SocietyCrest size="sm" />}
                                <span className="font-body text-body-md">{s.name}</span>
                              </div>
                            </td>
                            <td className="px-gutter-md py-3 font-mono text-mono-sm whitespace-nowrap">
                              {s.regNo}
                            </td>
                            <td className="px-gutter-md py-3 font-body text-body-md text-right tabular-nums">
                              {s.units}
                            </td>
                            <td className="px-gutter-md py-3">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-body text-label-sm whitespace-nowrap ${statusPill(
                                    s.status
                                  )}`}
                                >
                                  {s.status}
                                </span>
                                {s.status === 'Pending KYC' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      approveSociety(s.id);
                                      showToast(`Approved KYC for ${s.name}.`);
                                    }}
                                    className="text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
                                  >
                                    Approve
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="xl:col-span-4 flex flex-col gap-gutter-md">
                  <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    System Audit &amp; Backups
                  </h2>
                  <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-body text-title-sm">Encrypted Backup</span>
                      <span className="px-2 py-0.5 rounded-full bg-light-success-container text-light-on-success-container font-body text-label-sm">
                        {backups[0]?.status || 'Healthy'}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Last snapshot: {backups[0]?.timestamp} · {backups[0]?.encryption}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        runBackupSnapshot();
                        showToast('AES-256 encrypted backup snapshot completed.');
                      }}
                      className="self-start text-label-md text-light-primary dark:text-dark-primary hover:underline"
                    >
                      Run Snapshot Now
                    </button>
                  </article>

                  <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
                    <h3 className="font-body text-title-sm">Recent Audit Events</h3>
                    <ul className="flex flex-col gap-gutter-xs text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {auditEvents.slice(0, 4).map((ev) => (
                        <li key={ev.id}>· {ev.action}</li>
                      ))}
                    </ul>
                  </article>
                </div>
              </section>
            </>
          )}

          {section === 'societies' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-title-lg">All Tenant Cooperative Societies</h2>
                <button
                  type="button"
                  onClick={() => setRegisterOpen(true)}
                  className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-md"
                >
                  Register Society
                </button>
              </div>
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                    <tr>
                      <th className="px-gutter-md py-3 text-label-md">Society</th>
                      <th className="px-gutter-md py-3 text-label-md">City</th>
                      <th className="px-gutter-md py-3 text-label-md">Reg. No</th>
                      <th className="px-gutter-md py-3 text-label-md text-right">Units</th>
                      <th className="px-gutter-md py-3 text-label-md">Status</th>
                      <th className="px-gutter-md py-3 text-label-md">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {societies.map((s) => (
                      <tr key={s.id}>
                        <td className="px-gutter-md py-3 font-medium">{s.name}</td>
                        <td className="px-gutter-md py-3 text-body-sm">{s.city}</td>
                        <td className="px-gutter-md py-3 font-mono text-mono-sm">{s.regNo}</td>
                        <td className="px-gutter-md py-3 text-right tabular-nums">{s.units}</td>
                        <td className="px-gutter-md py-3">
                          <span className={`px-2.5 py-0.5 rounded-full text-label-sm ${statusPill(s.status)}`}>
                            {s.status}
                          </span>
                        </td>
                        <td className="px-gutter-md py-3">
                          {s.status === 'Pending KYC' ? (
                            <button
                              type="button"
                              onClick={() => {
                                approveSociety(s.id);
                                showToast(`Activated ${s.name}.`);
                              }}
                              className="text-label-md text-light-primary dark:text-dark-primary hover:underline"
                            >
                              Approve KYC
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                toggleSocietyStatus(s.id);
                                showToast(`Updated status for ${s.name}.`);
                              }}
                              className="text-label-md text-light-on-surface-variant hover:underline"
                            >
                              {s.status === 'Active' ? 'Suspend' : 'Reactivate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {section === 'approvals' && (
            <section className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg">Pending Society KYC &amp; Onboarding Approvals</h2>
              {pendingApprovals.length === 0 ? (
                <div className="p-gutter-xl text-center bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md">
                  <p className="font-headline text-title-md">All society KYC queues are clear.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  {pendingApprovals.map((s) => (
                    <article
                      key={s.id}
                      className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-mono-sm">{s.regNo}</span>
                        <span className="px-2 py-0.5 rounded-full bg-light-warning-container text-light-on-warning-container text-label-sm">
                          Pending KYC
                        </span>
                      </div>
                      <h3 className="font-headline text-title-md">{s.name}</h3>
                      <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {s.city} · {s.units} Units · Admin: {s.adminName} ({s.adminEmail})
                      </p>
                      <div className="pt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            approveSociety(s.id);
                            showToast(`KYC verified & tenant provisioned for ${s.name}.`);
                          }}
                          className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-md"
                        >
                          Approve &amp; Activate Tenant
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {section === 'admins' && (
            <section className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg">Tenant Society Administrators &amp; MFA</h2>
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                    <tr>
                      <th className="px-gutter-md py-3 text-label-md">Administrator</th>
                      <th className="px-gutter-md py-3 text-label-md">Email</th>
                      <th className="px-gutter-md py-3 text-label-md">Assigned Society</th>
                      <th className="px-gutter-md py-3 text-label-md">2FA / MFA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {societies.map((s) => (
                      <tr key={s.id}>
                        <td className="px-gutter-md py-3 font-medium">{s.adminName}</td>
                        <td className="px-gutter-md py-3 font-mono text-mono-sm">{s.adminEmail}</td>
                        <td className="px-gutter-md py-3 text-body-sm">{s.name}</td>
                        <td className="px-gutter-md py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-label-sm ${
                              s.mfaEnabled
                                ? 'bg-light-success-container text-light-on-success-container'
                                : 'bg-light-warning-container text-light-on-warning-container'
                            }`}
                          >
                            {s.mfaEnabled ? 'MFA Enforced' : 'Pending Enrollment'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {section === 'audit' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-title-lg">Immutable Cross-Tenant Audit Logs</h2>
                <input
                  type="search"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter by actor, society, or action..."
                  className="px-3.5 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-body-md w-full sm:w-72"
                />
              </div>
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {auditEvents
                  .filter(
                    (ev) =>
                      ev.action.toLowerCase().includes(auditSearch.toLowerCase()) ||
                      ev.actor.toLowerCase().includes(auditSearch.toLowerCase()) ||
                      ev.tenant.toLowerCase().includes(auditSearch.toLowerCase())
                  )
                  .map((ev) => (
                    <div key={ev.id} className="p-gutter-md flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-body text-title-sm">{ev.action}</p>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {ev.actor} · {ev.tenant}
                        </p>
                      </div>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {ev.timestamp}
                      </span>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {section === 'backups' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-title-lg">Encrypted Backups &amp; Security Controls</h2>
                <div className="flex gap-2">
                  {securityAlertsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        clearSecurityAlerts();
                        showToast('Rate-limit IP alert acknowledged and mitigated.');
                      }}
                      className="px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
                    >
                      Resolve {securityAlertsCount} Security Alerts
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      runBackupSnapshot();
                      showToast('Manual AES-256 snapshot created.');
                    }}
                    className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-md"
                  >
                    Create Snapshot
                  </button>
                </div>
              </div>
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {backups.map((b) => (
                  <div key={b.id} className="p-gutter-md flex items-center justify-between gap-2">
                    <div>
                      <p className="font-body text-title-sm">{b.timestamp}</p>
                      <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {b.size} · {b.encryption}
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-light-success-container text-light-on-success-container text-label-sm">
                      {b.status}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Dock */}
      <nav
        aria-label="Mobile Super Admin Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-20 h-16 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-t border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-4"
      >
        {(
          [
            { id: 'platform', label: 'Platform', icon: 'hub' },
            { id: 'societies', label: 'Societies', icon: 'apartment' },
            { id: 'audit', label: 'Audit', icon: 'policy' },
            { id: 'backups', label: 'Backups', icon: 'cloud_done' },
          ] as const
        ).map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 ${
                active
                  ? 'text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {item.icon}
              </span>
              <span className="font-body text-label-sm">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Register New Society Modal */}
      <Modal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title="Register Cooperative Society Tenant"
        subtitle="Provisions an isolated database schema and society secretary workspace."
      >
        <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Cooperative Society Name</span>
            <input
              type="text"
              required
              value={newSoc.name}
              onChange={(e) => setNewSoc({ ...newSoc, name: e.target.value })}
              placeholder="e.g. Vasundhara Co-op Housing Society"
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Registration No.</span>
              <input
                type="text"
                required
                value={newSoc.regNo}
                onChange={(e) => setNewSoc({ ...newSoc, regNo: e.target.value })}
                className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Total Units</span>
              <input
                type="number"
                required
                min={10}
                value={newSoc.units}
                onChange={(e) => setNewSoc({ ...newSoc, units: Number(e.target.value) })}
                className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant tabular-nums"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Secretary Name</span>
              <input
                type="text"
                required
                value={newSoc.adminName}
                onChange={(e) => setNewSoc({ ...newSoc, adminName: e.target.value })}
                className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Secretary Email</span>
              <input
                type="email"
                required
                value={newSoc.adminEmail}
                onChange={(e) => setNewSoc({ ...newSoc, adminEmail: e.target.value })}
                className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              />
            </label>
          </div>
          <div className="flex justify-end gap-gutter-sm mt-2">
            <button
              type="button"
              onClick={() => setRegisterOpen(false)}
              className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
            >
              Provision Tenant
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
