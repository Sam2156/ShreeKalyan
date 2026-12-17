import React, { useEffect, useMemo, useState } from 'react';
import { api, downloadProtectedFile } from '../lib/api';
import { Modal } from '../components/Modal';
import { ReceiptModal } from '../components/ReceiptModal';
import { SocietyCrest } from '../components/SocietyCrest';
import { useSociety } from '../context/SocietyContext';
import { AdminSection, ComplaintRecord, PaymentRecord, UserRole } from '../types';

const NAV_ITEMS: { id: AdminSection; label: string; icon: string }[] = [
  { id: 'overview', label: 'Dashboard', icon: 'dashboard' },
  { id: 'members', label: 'Members & Flats', icon: 'group' },
  { id: 'maintenance', label: 'Maintenance', icon: 'receipt_long' },
  { id: 'payments', label: 'Payments', icon: 'payments' },
  { id: 'accounting', label: 'Accounting', icon: 'account_balance' },
  { id: 'complaints', label: 'Complaints', icon: 'support_agent' },
  { id: 'meetings', label: 'Meetings & Voting', icon: 'how_to_vote' },
  { id: 'visitors', label: 'Security & Gate', icon: 'security' },
  { id: 'users', label: 'Users & Logins', icon: 'manage_accounts' },
  { id: 'reports', label: 'Reports & Excel', icon: 'analytics' },
];

const ROLE_LABELS: Record<string, string> = {
  society_admin: 'Society Admin',
  chairman: 'Chairman',
  secretary: 'Secretary',
  treasurer: 'Treasurer',
  accountant: 'Accountant',
  auditor: 'Auditor',
  member: 'Member',
};

interface LoginUser {
  _id: string;
  name: string;
  email: string;
  role: string;
  status: 'active' | 'inactive' | 'suspended';
  lastLoginAt?: string;
}

export const SocietyAdminDashboard: React.FC = () => {
  const {
    isDark,
    toggleTheme,
    signOut,
    switchRole,
    members,
    payments,
    expenses,
    complaints,
    meetings,
    visitors,
    notices,
    auditEvents,
    monthlyAmount,
    activePeriod,
    dataLoading,
    dataError,
    authUser,
    generateMonthlyBills,
    recordCashPayment,
    reversePayment,
    addMember,
    importMembers,
    addExpense,
    openExpenseBill,
    updateComplaint,
    scheduleMeeting,
    updateVisitorStatus,
    publishNotice,
  } = useSociety();

  const [section, setSection] = useState<AdminSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [toast, setToast] = useState<string>('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentRecord | null>(null);

  // Modals
  const [generateOpen, setGenerateOpen] = useState(false);
  const [billPeriod, setBillPeriod] = useState(activePeriod);
  const [busy, setBusy] = useState(false);
  const canRecordCash = !!authUser?.permissions.includes('payments:record');
  const canReverse = !!authUser?.permissions.includes('payments:refund');
  const canWriteMembers = !!authUser?.permissions.includes('members:write');
  const canGenerate = !!authUser?.permissions.includes('maintenance:generate');
  const canWriteExpenses = !!authUser?.permissions.includes('expenses:write');
  const [invite, setInvite] = useState<{ name: string; link: string } | null>(null);
  const [users, setUsers] = useState<LoginUser[]>([]);
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', role: 'treasurer' });
  const canManageUsers = !!authUser?.permissions.includes('users:create');
  const roleOptions = authUser?.role === 'society_admin'
    ? ['treasurer', 'society_admin', 'chairman', 'secretary', 'accountant', 'auditor', 'member']
    : ['member'];
  const nowMonth = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 7);
  const [exportYear, setExportYear] = useState(Number(nowMonth.slice(0, 4)));
  const [exportMonth, setExportMonth] = useState(nowMonth);
  const [openingAmount, setOpeningAmount] = useState('');
  const [openingMonth, setOpeningMonth] = useState(nowMonth);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');

  const [agendaOpen, setAgendaOpen] = useState(false);
  const [selectedMeetingId, setSelectedMeetingId] = useState<string>('mtg-1');

  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [newMember, setNewMember] = useState({
    name: '',
    unit: '',
    lane: '',
    occupancy: 'Owner Occupied' as const,
    createLogin: false,
    plotAreaSqFt: 0,
    parkingSlots: '',
    familyCount: 1,
    vehicleNumber: '',
    phone: '',
    email: '',
  });

  const [recordPayOpen, setRecordPayOpen] = useState(false);
  const [payBillId, setPayBillId] = useState('');

  const [addExpenseOpen, setAddExpenseOpen] = useState(false);
  const todayIso = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const [newExpense, setNewExpense] = useState({
    category: 'Repairs & Maintenance',
    vendor: '',
    description: '',
    amount: 0,
    date: todayIso(),
    file: null as File | null,
  });

  const [addMeetingOpen, setAddMeetingOpen] = useState(false);
  const [newMeeting, setNewMeeting] = useState({
    title: '',
    dateTime: 'Sunday, 27 Dec 2026 • 10:30 AM',
    venue: 'Society Clubhouse',
    agendaText: 'Review monthly maintenance compliance\nApprove garden maintenance contract',
  });

  const [addNoticeOpen, setAddNoticeOpen] = useState(false);
  const [newNotice, setNewNotice] = useState({
    tag: 'Important Notice' as const,
    title: '',
    body: '',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

  // Live numbers from the real bills of the active month
  const decPayments = useMemo(() => payments.filter((p) => p.periodKey === activePeriod), [payments, activePeriod]);
  const pendingOrClearingPayments = useMemo(() => decPayments.filter((p) => p.status !== 'Verified'), [decPayments]);
  const totalCollection = decPayments.filter((p) => p.status === 'Verified').reduce((sum, p) => sum + p.amount, 0);
  const targetAmount = decPayments.reduce((sum, p) => sum + p.amount, 0) || members.length * monthlyAmount;
  const collectionPct = targetAmount ? ((totalCollection / targetAmount) * 100).toFixed(1) : '0.0';
  const totalPending = pendingOrClearingPayments.reduce((sum, p) => sum + p.amount, 0);
  const pendingUnitsCount = pendingOrClearingPayments.length;
  const totalExpenses = expenses.filter((e) => !e.reversed).reduce((sum, e) => sum + e.amount, 0);
  const openComplaints = complaints.filter((c) => c.status !== 'Resolved');
  const highPriorityCount = openComplaints.filter((c) => c.priority === 'High').length;

  const totalUnitsCount = members.length;
  const totalMembersCount = members.reduce((s, m) => s + m.familyCount, 0);
  const vacantCount = members.filter((m) => m.occupancy === 'Vacant').length;
  const periodName = decPayments[0]?.period ?? activePeriod;

  const exportLedgerCsv = () => {
    const headers = ['Receipt ID', 'Period', 'Member', 'Bungalow', 'Mode', 'Amount (INR)', 'Status', 'Timestamp'];
    const rows = payments.map((p) => [
      p.receiptId,
      p.period,
      `"${p.memberName}"`,
      p.unit,
      `"${p.mode}"`,
      String(p.amount),
      p.status,
      `"${p.paidAt}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kalyan_society_maintenance_ledger.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Exported maintenance ledger CSV.');
  };

  const fail = (err: unknown) => showToast(err instanceof Error ? err.message : 'Something went wrong');

  const handleGenerateBillsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await generateMonthlyBills(billPeriod);
      setGenerateOpen(false);
      showToast(
        r.created
          ? `Created ${r.created} bills of ₹${monthlyAmount.toLocaleString('en-IN')} each.`
          : 'All bills for this month already exist.'
      );
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const handleAddMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMember.name.trim() || !newMember.unit.trim()) return;
    setBusy(true);
    try {
      const link = await addMember({ ...newMember, createLogin: newMember.createLogin && !!newMember.email });
      if (link) setInvite({ name: newMember.name, link });
      setAddMemberOpen(false);
      setNewMember({ ...newMember, name: '', unit: '', parkingSlots: '', vehicleNumber: '', phone: '', email: '', createLogin: false });
      showToast('Member saved.');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // One member per line:  bungalow, name, phone(optional)
    const rows = importText
      .split('\n')
      .map((l) => l.split(',').map((x) => x.trim()))
      .filter((c) => c[0] && c[1])
      .map((c) => ({ unit: c[0], name: c[1], ...(c[2] ? { phone: c[2] } : {}) }));
    if (!rows.length) {
      showToast('Add at least one line like: 12, Ramesh Patel, 9825012345');
      return;
    }
    setBusy(true);
    try {
      const r = await importMembers(rows);
      setImportOpen(false);
      setImportText('');
      showToast(`Added ${r.created} members${r.skipped.length ? `; skipped ${r.skipped.length} duplicate bungalow numbers` : ''}.`);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const recordCash = async (billId: string) => {
    setBusy(true);
    try {
      const receipt = await recordCashPayment(billId);
      setRecordPayOpen(false);
      setPayBillId('');
      setSelectedReceipt(receipt);
      showToast(`Cash received. Receipt ${receipt.receiptId} created.`);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const handleRecordOfflineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (payBillId) void recordCash(payBillId);
  };

  const undoPayment = async (p: PaymentRecord) => {
    const reason = window.prompt(`Why are you cancelling receipt ${p.receiptId}? (this stays in the records)`);
    if (!reason || reason.trim().length < 5) {
      if (reason !== null) showToast('Please write a reason (at least 5 letters).');
      return;
    }
    try {
      await reversePayment(p.id, reason.trim());
      showToast(`Receipt ${p.receiptId} cancelled. The bill is unpaid again.`);
    } catch (err) {
      fail(err);
    }
  };

  const handleAddExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExpense.vendor.trim() || !newExpense.description.trim() || !(newExpense.amount > 0)) return;
    setBusy(true);
    try {
      await addExpense({
        date: newExpense.date,
        category: newExpense.category,
        vendor: newExpense.vendor,
        description: newExpense.description,
        amount: Number(newExpense.amount),
        file: newExpense.file,
      });
      setAddExpenseOpen(false);
      setNewExpense({ category: 'Repairs & Maintenance', vendor: '', description: '', amount: 0, date: todayIso(), file: null });
      showToast('Expense saved. Every member can now see it.');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const loadUsers = async () => {
    try {
      const r = await api<{ users: LoginUser[] }>('/users');
      setUsers(r.users);
    } catch (err) {
      fail(err);
    }
  };

  const handleAddUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api<{ emailSent: boolean; inviteLink?: string }>('/users', { method: 'POST', body: JSON.stringify(newUser) });
      setAddUserOpen(false);
      if (r.inviteLink) setInvite({ name: newUser.name, link: r.inviteLink });
      else showToast(`Login created. A link was emailed to ${newUser.email}.`);
      setNewUser({ name: '', email: '', role: roleOptions[0] });
      await loadUsers();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const sendNewLink = async (u: LoginUser) => {
    try {
      const r = await api<{ emailSent: boolean; inviteLink?: string }>(`/users/${u._id}/invite`, { method: 'POST' });
      if (r.inviteLink) setInvite({ name: u.name, link: r.inviteLink });
      else showToast(`A new link was emailed to ${u.email}.`);
    } catch (err) {
      fail(err);
    }
  };

  const toggleUser = async (u: LoginUser) => {
    const next = u.status === 'active' ? 'inactive' : 'active';
    if (next === 'inactive' && !window.confirm(`Switch off the login of ${u.name}? They will be signed out.`)) return;
    try {
      await api(`/users/${u._id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
      await loadUsers();
    } catch (err) {
      fail(err);
    }
  };

  const exportExcel = async (sheet: 'all' | 'maintenance' | 'payments' | 'expenses' | 'balance') => {
    try {
      await downloadProtectedFile(
        `/reports/export?sheet=${sheet}&year=${exportYear}&month=${exportMonth}`,
        `society-${sheet}.xlsx`
      );
    } catch (err) {
      fail(err);
    }
  };

  const saveOpeningBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/society/opening-balance', {
        method: 'PATCH',
        body: JSON.stringify({ amount: Number(openingAmount || 0), month: openingMonth }),
      });
      showToast('Opening balance saved.');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (section === 'users' && authUser?.permissions.includes('users:read')) void loadUsers();
    if (section === 'reports' && authUser?.permissions.includes('society:read')) {
      api<{ society: { openingBalance?: number; openingBalanceMonth?: string } }>('/society')
        .then((r) => {
          setOpeningAmount(String(r.society.openingBalance ?? 0));
          if (r.society.openingBalanceMonth) setOpeningMonth(r.society.openingBalanceMonth);
        })
        .catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  const handleScheduleMeetingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMeeting.title.trim()) return;
    scheduleMeeting({
      title: newMeeting.title,
      dateTime: newMeeting.dateTime,
      venue: newMeeting.venue,
      agenda: newMeeting.agendaText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setAddMeetingOpen(false);
    setNewMeeting({
      title: '',
      dateTime: 'Sunday, 27 Dec 2026 • 10:30 AM',
      venue: 'Society Clubhouse',
      agendaText: 'Review monthly maintenance compliance',
    });
    showToast('Society meeting scheduled & committee notified.');
  };

  const handlePublishNoticeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNotice.title.trim() || !newNotice.body.trim()) return;
    publishNotice(newNotice);
    setAddNoticeOpen(false);
    setNewNotice({ tag: 'Important Notice', title: '', body: '' });
    showToast('Circular published to all resident portals.');
  };

  const statusBadge = (status: PaymentRecord['status']) => {
    if (status === 'Verified') {
      return 'bg-light-success-container text-light-on-success-container';
    }
    if (status === 'Unpaid') {
      return 'bg-light-warning-container text-light-on-warning-container';
    }
    return 'bg-light-error-container text-light-on-error-container';
  };

  const complaintBadge = (status: ComplaintRecord['status']) => {
    if (status === 'Resolved') return 'bg-light-success-container text-light-on-success-container';
    if (status === 'In Progress') return 'bg-light-warning-container text-light-on-warning-container';
    return 'bg-light-error-container text-light-on-error-container';
  };

  const activeMeeting = meetings.find((m) => m.id === selectedMeetingId) || meetings[0];

  return (
    <div className="min-h-screen flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Persistent Desktop Sidebar Navigation */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-r border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex-col justify-between gap-gutter-lg min-h-screen sticky top-0 h-screen overflow-y-auto">
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex items-center gap-gutter-sm px-2 py-1">
            <SocietyCrest size="md" />
            <div className="min-w-0">
              <p className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                Shree Kalyan
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                Bungalows Parivar
              </p>
            </div>
          </div>

          <nav aria-label="Society Admin Navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.filter(
              (item) =>
                (item.id !== 'users' || authUser?.permissions.includes('users:read')) &&
                (item.id !== 'reports' || authUser?.permissions.includes('reports:read'))
            ).map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setSearchQuery('');
                    setStatusFilter('All');
                  }}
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
                  {item.id === 'complaints' && openComplaints.length > 0 && (
                    <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-light-secondary text-light-on-secondary font-body text-label-sm tabular-nums">
                      {openComplaints.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Profile & Workspace Switcher */}
        <div className="flex flex-col gap-gutter-sm">
          <div className="p-3 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-sm shrink-0">
              {(authUser?.name ?? '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-body text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                {authUser?.name}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {authUser?.roleLabel}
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

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 min-h-14 lg:min-h-16 py-2 px-gutter-md lg:px-gutter-lg bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-lowest/90 backdrop-blur-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm lg:gap-gutter-md">
            <SocietyCrest size="sm" className="lg:hidden" />
            <h1 className="font-headline text-title-md lg:text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {section === 'overview'
                ? 'Society Admin Dashboard'
                : NAV_ITEMS.find((n) => n.id === section)?.label}
            </h1>
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-success-container text-light-on-success-container font-body text-label-sm">
              FY 2026–27
            </span>
          </div>

          <div className="flex items-center gap-gutter-xs lg:gap-gutter-sm relative">

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex items-center justify-center w-9 h-9 lg:w-10 lg:h-10 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-md lg:text-title-lg" aria-hidden="true">
                {isDark ? 'light_mode' : 'dark_mode'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Notifications"
              className="relative inline-flex items-center justify-center w-9 h-9 lg:w-10 lg:h-10 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-md lg:text-title-lg" aria-hidden="true">
                notifications
              </span>
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-light-secondary" />
            </button>

            <button
              type="button"
              onClick={() => setGenerateOpen(true)}
              disabled={!canGenerate}
              title={!canGenerate ? 'Only the Treasurer can do this' : undefined}
              className="hidden sm:inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                add_card
              </span>
              <span>Generate Monthly Bills</span>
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

            {/* Notifications Popover */}
            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md shadow-xl p-gutter-md z-40">
                <div className="flex items-center justify-between pb-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <span className="font-headline text-title-sm">Recent Alerts</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-body-sm text-light-primary dark:text-dark-primary hover:underline"
                  >
                    Close
                  </button>
                </div>
                <ul className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant mt-1">
                  <li className="py-2 text-body-sm">
                    <p className="font-semibold">{pendingUnitsCount} bungalows have not paid yet</p>
                    <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      ₹{totalPending.toLocaleString('en-IN')} pending for {periodName}
                    </p>
                  </li>
                  <li className="py-2 text-body-sm">
                    <p className="font-semibold">{openComplaints.length} Open Maintenance Tickets</p>
                    <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {highPriorityCount} marked high priority
                    </p>
                  </li>
                  <li className="py-2 text-body-sm">
                    <p className="font-semibold">Q3 Committee Review on 20 Dec</p>
                    <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      14 / 15 committee members confirmed
                    </p>
                  </li>
                </ul>
              </div>
            )}
          </div>
        </header>

        {/* Toast Feedback */}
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

        {/* Main Content Area */}
        <main className="p-gutter-md lg:p-gutter-lg pb-24 lg:pb-gutter-lg flex flex-col gap-gutter-md lg:gap-gutter-lg">
          {section === 'overview' && (
            <>
              {/* Mobile Primary Action Button */}
              <button
                type="button"
                onClick={() => setGenerateOpen(true)}
              disabled={!canGenerate}
              title={!canGenerate ? 'Only the Treasurer can do this' : undefined}
                className="sm:hidden w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  add_card
                </span>
                <span>Generate Monthly Bills</span>
              </button>

              {/* Row 1: 4 Key KPI Cards */}
              <section
                aria-label="Key society metrics"
                className="grid grid-cols-2 xl:grid-cols-4 gap-gutter-sm lg:gap-gutter-md items-stretch"
              >
                <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
                  <header className="flex items-center justify-between gap-gutter-sm">
                    <h2 className="font-body text-label-sm lg:text-title-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Monthly Collection
                    </h2>
                    <span
                      className="hidden sm:inline material-symbols-outlined text-light-primary dark:text-dark-primary text-title-lg"
                      aria-hidden="true"
                    >
                      payments
                    </span>
                  </header>
                  <div>
                    <p className="font-headline text-headline-sm lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      ₹{totalCollection.toLocaleString('en-IN')}
                    </p>
                    <p className="font-body text-body-sm text-light-success dark:text-dark-success mt-1">
                      {collectionPct}% of ₹5,76,000 target
                    </p>
                  </div>
                </article>

                <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
                  <header className="flex items-center justify-between gap-gutter-sm">
                    <h2 className="font-body text-label-sm lg:text-title-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Pending Maintenance
                    </h2>
                    <span
                      className="hidden sm:inline material-symbols-outlined text-light-warning dark:text-dark-warning text-title-lg"
                      aria-hidden="true"
                    >
                      pending_actions
                    </span>
                  </header>
                  <div>
                    <p className="font-headline text-headline-sm lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      ₹{totalPending.toLocaleString('en-IN')}
                    </p>
                    <p className="font-body text-body-sm text-light-warning dark:text-dark-warning mt-1">
                      {pendingUnitsCount} bungalows due by 20 Dec
                    </p>
                  </div>
                </article>

                <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
                  <header className="flex items-center justify-between gap-gutter-sm">
                    <h2 className="font-body text-label-sm lg:text-title-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Bungalows &amp; Members
                    </h2>
                    <span
                      className="hidden sm:inline material-symbols-outlined text-light-tertiary dark:text-dark-tertiary text-title-lg"
                      aria-hidden="true"
                    >
                      home_work
                    </span>
                  </header>
                  <div>
                    <p className="font-headline text-headline-sm lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {totalUnitsCount} / {totalMembersCount}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                      {totalUnitsCount - vacantCount} occupied · {vacantCount} vacant
                    </p>
                  </div>
                </article>

                <article className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
                  <header className="flex items-center justify-between gap-gutter-sm">
                    <h2 className="font-body text-label-sm lg:text-title-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Monthly Expenses
                    </h2>
                    <span
                      className="hidden sm:inline material-symbols-outlined text-light-secondary dark:text-dark-secondary text-title-lg"
                      aria-hidden="true"
                    >
                      account_balance_wallet
                    </span>
                  </header>
                  <div>
                    <p className="font-headline text-headline-sm lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      ₹{totalExpenses.toLocaleString('en-IN')}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                      Security, water &amp; gardening
                    </p>
                  </div>
                </article>
              </section>

              {/* Row 2: Recent Payments Table + Open Complaints & Upcoming Meetings */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
                {/* Recent Payments (8 cols) */}
                <div className="xl:col-span-8 flex flex-col gap-gutter-md">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <div>
                      <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                        Recent Maintenance Payments
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Cash payments recorded by the Treasurer, each with a numbered receipt
                      </p>
                    </div>
                    <div className="flex items-center gap-gutter-xs">
                      <button
                        type="button"
                        onClick={() => setRecordPayOpen(true)}
              disabled={!canRecordCash}
              title={!canRecordCash ? 'Only the Treasurer can do this' : undefined}
                        className="shrink-0 inline-flex items-center gap-gutter-xs px-3 py-1.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md hover:bg-light-surface-container"
                      >
                        Record Payment
                      </button>
                      <button
                        type="button"
                        onClick={exportLedgerCsv}
                        className="shrink-0 inline-flex items-center gap-gutter-xs px-3 py-1.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low"
                      >
                        Export Ledger
                      </button>
                    </div>
                  </div>

                  <div className="w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                        <tr>
                          <th
                            scope="col"
                            className="px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          >
                            Receipt
                          </th>
                          <th
                            scope="col"
                            className="px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          >
                            Member &amp; Bungalow
                          </th>
                          <th
                            scope="col"
                            className="hidden sm:table-cell px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          >
                            Mode
                          </th>
                          <th
                            scope="col"
                            className="px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-right"
                          >
                            Amount
                          </th>
                          <th
                            scope="col"
                            className="min-w-[130px] px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          >
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                        {decPayments.slice(0, 6).map((p) => (
                          <tr
                            key={p.id}
                            onClick={() => setSelectedReceipt(p)}
                            className="cursor-pointer hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
                          >
                            <td className="px-gutter-md py-3 font-mono text-mono-md tabular-nums whitespace-nowrap">
                              {p.receiptId}
                            </td>
                            <td className="px-gutter-md py-3 font-body text-body-md">
                              {p.memberName} · {p.unit}
                            </td>
                            <td className="hidden sm:table-cell px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {p.mode}
                            </td>
                            <td className="px-gutter-md py-3 font-body text-body-md text-right tabular-nums whitespace-nowrap">
                              ₹{p.amount.toLocaleString('en-IN')}.00
                            </td>
                            <td className="px-gutter-md py-3">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-body text-label-sm whitespace-nowrap ${statusBadge(
                                    p.status
                                  )}`}
                                >
                                  {p.status}
                                </span>
                                {p.status !== 'Verified' && canRecordCash && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void recordCash(p.id);
                                    }}
                                    className="text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
                                  >
                                    Record cash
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

                {/* Right Column: Open Complaints & Upcoming Meetings (4 cols) */}
                <div className="xl:col-span-4 flex flex-col gap-gutter-md">
                  <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                    <header className="flex items-center justify-between gap-2">
                      <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Open Complaints ({openComplaints.length})
                      </h2>
                      <span className="px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-body text-label-sm whitespace-nowrap">
                        {highPriorityCount} High Priority
                      </span>
                    </header>
                    <div className="flex flex-col gap-gutter-sm">
                      {openComplaints.slice(0, 3).map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded bg-light-surface-container-low dark:bg-dark-surface-container flex items-start justify-between gap-gutter-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-body text-title-sm text-light-on-surface dark:text-dark-on-surface">
                              {c.title}
                            </p>
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {c.assignedTo !== 'Unassigned'
                                ? `Assigned: ${c.assignedTo}`
                                : `${c.unit} · Reported by ${c.reportedBy}`}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next =
                                c.status === 'Open' ? 'In Progress' : 'Resolved';
                              updateComplaint(
                                c.id,
                                next,
                                c.assignedTo === 'Unassigned' ? 'Ramesh (Technician)' : c.assignedTo
                              );
                              showToast(`Ticket ${c.ticketNo} marked ${next}.`);
                            }}
                            title="Click to advance status"
                            className={`shrink-0 px-2 py-0.5 rounded font-body text-label-sm whitespace-nowrap ${complaintBadge(
                              c.status
                            )}`}
                          >
                            {c.status}
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('complaints')}
                      className="self-start font-body text-label-md text-light-primary dark:text-dark-primary hover:underline"
                    >
                      Manage all {openComplaints.length} open complaints
                    </button>
                  </article>

                  {meetings[0] && (
                    <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
                      <header className="flex items-center justify-between">
                        <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                          Upcoming Meeting
                        </h2>
                        <span
                          className="material-symbols-outlined text-light-tertiary dark:text-dark-tertiary text-title-lg"
                          aria-hidden="true"
                        >
                          event
                        </span>
                      </header>
                      <p className="font-body text-title-sm text-light-on-surface dark:text-dark-on-surface">
                        {meetings[0].title}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {meetings[0].dateTime} · {meetings[0].venue}
                      </p>
                      <div className="pt-gutter-xs flex items-center justify-between">
                        <span className="font-body text-body-sm text-light-primary dark:text-dark-primary">
                          {meetings[0].confirmedCount} / {meetings[0].totalInvited} Committee Confirmed
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMeetingId(meetings[0].id);
                            setAgendaOpen(true);
                          }}
                          className="font-body text-label-md text-light-primary dark:text-dark-primary hover:underline"
                        >
                          View Agenda
                        </button>
                      </div>
                    </article>
                  )}
                </div>
              </section>
            </>
          )}

          {section === 'members' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm flex-1 max-w-md">
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search member name, bungalow, or vehicle..."
                    className="w-full px-3.5 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
              disabled={!canWriteMembers}
              title={!canWriteMembers ? 'Only the Treasurer can do this' : undefined}
                  className="px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md"
                >
                  Add Many
                </button>
                <button
                  type="button"
                  onClick={() => setAddMemberOpen(true)}
              disabled={!canWriteMembers}
              title={!canWriteMembers ? 'Only the Treasurer can do this' : undefined}
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    person_add
                  </span>
                  <span>Add Member / Bungalow</span>
                </button>
              </div>

              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                    <tr>
                      <th className="px-gutter-md py-3 text-label-md">Member ID</th>
                      <th className="px-gutter-md py-3 text-label-md">Resident</th>
                      <th className="px-gutter-md py-3 text-label-md">Bungalow</th>
                      <th className="px-gutter-md py-3 text-label-md">Occupancy</th>
                      <th className="px-gutter-md py-3 text-label-md">Vehicle</th>
                      <th className="px-gutter-md py-3 text-label-md text-right">Plot (sq.ft)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {members
                      .filter(
                        (m) =>
                          m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          m.unit.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          m.vehicleNumber.toLowerCase().includes(searchQuery.toLowerCase())
                      )
                      .map((m) => (
                        <tr key={m.id} className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container">
                          <td className="px-gutter-md py-3 font-mono text-mono-md">{m.memberCode}</td>
                          <td className="px-gutter-md py-3">
                            <p className="font-body text-title-sm">{m.name}</p>
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {m.phone}
                            </p>
                          </td>
                          <td className="px-gutter-md py-3 font-mono text-mono-md">
                            {m.unit} ({m.lane})
                          </td>
                          <td className="px-gutter-md py-3 text-body-sm">{m.occupancy}</td>
                          <td className="px-gutter-md py-3 font-mono text-mono-sm">{m.vehicleNumber}</td>
                          <td className="px-gutter-md py-3 text-right tabular-nums">
                            {m.plotAreaSqFt.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {(section === 'maintenance' || section === 'payments') && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-1 p-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  {['All', 'Verified', 'Unpaid', 'Overdue'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1.5 rounded text-label-md transition-colors ${
                        statusFilter === st
                          ? 'bg-light-primary text-light-on-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-end gap-gutter-sm">
                  {authUser?.permissions.includes('reports:read') && (
                    <>
                      <label className="flex flex-col gap-1">
                        <span className="text-label-md">Excel month</span>
                        <input
                          type="month"
                          value={exportMonth}
                          onChange={(e) => setExportMonth(e.target.value)}
                          className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => void exportExcel('payments')}
                        className="px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md"
                      >
                        Export Payments Excel
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setRecordPayOpen(true)}
              disabled={!canRecordCash}
              title={!canRecordCash ? 'Only the Treasurer can do this' : undefined}
                    className="px-gutter-md py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md"
                  >
                    Record Cash Payment
                  </button>
                  <button
                    type="button"
                    onClick={exportLedgerCsv}
                    className="px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md"
                  >
                    Export CSV
                  </button>
                </div>
              </div>

              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                    <tr>
                      <th className="px-gutter-md py-3 text-label-md">Reference</th>
                      <th className="px-gutter-md py-3 text-label-md">Period</th>
                      <th className="px-gutter-md py-3 text-label-md">Member · Unit</th>
                      <th className="px-gutter-md py-3 text-label-md">Mode</th>
                      <th className="px-gutter-md py-3 text-label-md text-right">Amount</th>
                      <th className="px-gutter-md py-3 text-label-md">Status</th>
                      <th className="px-gutter-md py-3 text-label-md">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {payments
                      .filter((p) => statusFilter === 'All' || p.status === statusFilter)
                      .map((p) => (
                        <tr key={p.id} className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container">
                          <td className="px-gutter-md py-3 font-mono text-mono-md">{p.receiptId}</td>
                          <td className="px-gutter-md py-3 text-body-md">{p.period}</td>
                          <td className="px-gutter-md py-3 text-body-md">
                            {p.memberName} · {p.unit}
                          </td>
                          <td className="px-gutter-md py-3 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {p.mode}
                          </td>
                          <td className="px-gutter-md py-3 text-right tabular-nums">
                            ₹{p.amount.toLocaleString('en-IN')}.00
                          </td>
                          <td className="px-gutter-md py-3">
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-full text-label-sm ${statusBadge(
                                p.status
                              )}`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="px-gutter-md py-3">
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => setSelectedReceipt(p)}
                                className="text-label-md text-light-primary dark:text-dark-primary hover:underline"
                              >
                                View
                              </button>
                              {p.status !== 'Verified' && canRecordCash && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void recordCash(p.id)}
                                  className="text-label-md text-light-success dark:text-dark-success hover:underline"
                                >
                                  Record cash
                                </button>
                              )}
                              {p.status === 'Verified' && canReverse && (
                                <button
                                  type="button"
                                  onClick={() => void undoPayment(p)}
                                  className="text-label-md text-light-error dark:text-dark-error hover:underline"
                                >
                                  Cancel receipt
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {section === 'accounting' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-headline text-title-lg">Double-Entry Expense Vouchers</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Total expenditure: ₹{totalExpenses.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-gutter-sm">
                  {authUser?.permissions.includes('reports:read') && (
                    <>
                      <label className="flex flex-col gap-1">
                        <span className="text-label-md">Excel month</span>
                        <input
                          type="month"
                          value={exportMonth}
                          onChange={(e) => setExportMonth(e.target.value)}
                          className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => void exportExcel('expenses')}
                        className="px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md"
                      >
                        Export Expense Excel
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setAddExpenseOpen(true)}
                    disabled={!canWriteExpenses}
                    title={!canWriteExpenses ? 'Only the Treasurer can do this' : undefined}
                    className="px-gutter-md py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md"
                  >
                    Add Expense &amp; Bill
                  </button>
                </div>
              </div>

              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                    <tr>
                      <th className="px-gutter-md py-3 text-label-md">Voucher</th>
                      <th className="px-gutter-md py-3 text-label-md">Date</th>
                      <th className="px-gutter-md py-3 text-label-md">Ledger Account</th>
                      <th className="px-gutter-md py-3 text-label-md">Vendor &amp; Narration</th>
                      <th className="px-gutter-md py-3 text-label-md">Bill</th>
                      <th className="px-gutter-md py-3 text-label-md text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {expenses.map((ex) => (
                      <tr key={ex.id} className={ex.reversed ? 'line-through opacity-50' : ''}>
                        <td className="px-gutter-md py-3 font-mono text-mono-md">{ex.voucherNo}</td>
                        <td className="px-gutter-md py-3 text-body-sm">{ex.date}</td>
                        <td className="px-gutter-md py-3 font-mono text-mono-sm">{ex.ledgerAccount}</td>
                        <td className="px-gutter-md py-3">
                          <p className="font-body text-title-sm">{ex.vendor}</p>
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {ex.description}
                          </p>
                        </td>
                        <td className="px-gutter-md py-3">
                          {ex.hasBill ? (
                            <button
                              type="button"
                              onClick={() => openExpenseBill(ex.id).catch(fail)}
                              className="text-label-md text-light-primary dark:text-dark-primary hover:underline"
                            >
                              View bill
                            </button>
                          ) : (
                            <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">No bill</span>
                          )}
                        </td>
                        <td className="px-gutter-md py-3 text-right tabular-nums font-semibold">
                          ₹{ex.amount.toLocaleString('en-IN')}.00
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {section === 'complaints' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-1 p-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  {['All', 'Open', 'In Progress', 'Resolved'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1.5 rounded text-label-md ${
                        statusFilter === st
                          ? 'bg-light-primary text-light-on-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {openComplaints.length} active tickets · {highPriorityCount} high priority
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {complaints
                  .filter((c) => statusFilter === 'All' || c.status === statusFilter)
                  .map((c) => (
                    <article
                      key={c.id}
                      className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {c.ticketNo} · {c.unit} · {c.priority} Priority
                          </span>
                          <span className={`px-2 py-0.5 rounded text-label-sm ${complaintBadge(c.status)}`}>
                            {c.status}
                          </span>
                        </div>
                        <h3 className="font-headline text-title-md mt-1">{c.title}</h3>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                          {c.description}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-2">
                        <select
                          aria-label={`Assign technician for ${c.ticketNo}`}
                          value={c.assignedTo}
                          onChange={(e) => {
                            updateComplaint(c.id, c.status === 'Open' ? 'In Progress' : c.status, e.target.value);
                            showToast(`Assigned ${c.ticketNo} to ${e.target.value}.`);
                          }}
                          className="text-body-sm px-2 py-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
                        >
                          <option value="Unassigned">Unassigned</option>
                          <option value="Ramesh (Technician)">Ramesh (Technician)</option>
                          <option value="Suresh (Plumber)">Suresh (Plumber)</option>
                          <option value="Mahendra (Gardener)">Mahendra (Gardener)</option>
                        </select>
                        <div className="flex items-center gap-2">
                          {c.status !== 'Resolved' && (
                            <button
                              type="button"
                              onClick={() => {
                                updateComplaint(c.id, 'Resolved');
                                showToast(`Resolved ticket ${c.ticketNo}.`);
                              }}
                              className="px-2.5 py-1 rounded bg-light-success-container text-light-on-success-container text-label-sm"
                            >
                              Mark Resolved
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
              </div>
            </section>
          )}

          {section === 'meetings' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <h2 className="font-headline text-title-lg">Meetings, Notices &amp; Member Ballots</h2>
                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => setAddNoticeOpen(true)}
                    className="px-gutter-md py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md"
                  >
                    Publish Notice
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddMeetingOpen(true)}
                    className="px-gutter-md py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md"
                  >
                    Schedule Meeting
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
                {meetings.map((m) => (
                  <article
                    key={m.id}
                    className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm"
                  >
                    <h3 className="font-headline text-title-md">{m.title}</h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {m.dateTime} · {m.venue}
                    </p>
                    <p className="font-body text-body-sm text-light-primary dark:text-dark-primary">
                      {m.confirmedCount} / {m.totalInvited} Confirmed
                    </p>
                    {m.hasVote && (
                      <div className="p-3 rounded bg-light-surface-container-low dark:bg-dark-surface-container text-body-sm">
                        <p className="font-semibold">Live Ballot: {m.voteQuestion}</p>
                        <p className="mt-1 tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          For: {m.votesFor} · Against: {m.votesAgainst} · Abstain: {m.votesAbstain}
                        </p>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMeetingId(m.id);
                        setAgendaOpen(true);
                      }}
                      className="self-start text-label-md text-light-primary dark:text-dark-primary hover:underline"
                    >
                      View Agenda
                    </button>
                  </article>
                ))}
              </div>

              <h3 className="font-headline text-title-md mt-2">Active Society Notices ({notices.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                {notices.map((n) => (
                  <article
                    key={n.id}
                    className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md"
                  >
                    <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {n.tag} · {n.date}
                    </p>
                    <h4 className="font-headline text-title-sm mt-1">{n.title}</h4>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                      {n.body}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {section === 'visitors' && (
            <section className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg">Security &amp; Gate Visitor Log</h2>
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                    <tr>
                      <th className="px-gutter-md py-3 text-label-md">Pass Code</th>
                      <th className="px-gutter-md py-3 text-label-md">Visitor</th>
                      <th className="px-gutter-md py-3 text-label-md">Bungalow</th>
                      <th className="px-gutter-md py-3 text-label-md">Purpose</th>
                      <th className="px-gutter-md py-3 text-label-md">Status</th>
                      <th className="px-gutter-md py-3 text-label-md">Gate Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {visitors.map((v) => (
                      <tr key={v.id}>
                        <td className="px-gutter-md py-3 font-mono text-mono-md">{v.passCode}</td>
                        <td className="px-gutter-md py-3">
                          <p className="font-body text-title-sm">{v.visitorName}</p>
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {v.time} {v.vehicle ? `· ${v.vehicle}` : ''}
                          </p>
                        </td>
                        <td className="px-gutter-md py-3 font-mono text-mono-md">{v.unit}</td>
                        <td className="px-gutter-md py-3 text-body-sm">{v.purpose}</td>
                        <td className="px-gutter-md py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-label-sm ${
                              v.status === 'Inside'
                                ? 'bg-light-warning-container text-light-on-warning-container'
                                : v.status === 'Pre-Approved'
                                ? 'bg-light-tertiary-container text-light-on-tertiary-container'
                                : 'bg-light-success-container text-light-on-success-container'
                            }`}
                          >
                            {v.status}
                          </span>
                        </td>
                        <td className="px-gutter-md py-3">
                          {v.status === 'Pre-Approved' && (
                            <button
                              type="button"
                              onClick={() => {
                                updateVisitorStatus(v.id, 'Inside');
                                showToast(`${v.visitorName} checked in at Main Gate.`);
                              }}
                              className="text-label-md text-light-primary dark:text-dark-primary hover:underline"
                            >
                              Check In
                            </button>
                          )}
                          {v.status === 'Inside' && (
                            <button
                              type="button"
                              onClick={() => {
                                updateVisitorStatus(v.id, 'Checked Out');
                                showToast(`${v.visitorName} checked out.`);
                              }}
                              className="text-label-md text-light-primary dark:text-dark-primary hover:underline"
                            >
                              Check Out
                            </button>
                          )}
                          {v.status === 'Checked Out' && (
                            <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              Completed
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {section === 'users' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-headline text-title-lg">Users &amp; Logins</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {authUser?.role === 'society_admin'
                      ? 'Create the Treasurer and other office-bearers. Each person gets a link to set their own password.'
                      : 'Member logins. Each member gets a link to set their own password.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNewUser({ name: '', email: '', role: roleOptions[0] });
                    setAddUserOpen(true);
                  }}
                  disabled={!canManageUsers}
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md disabled:opacity-60"
                >
                  Add Login
                </button>
              </div>
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                <table className="w-full text-left font-body text-body-md">
                  <thead className="bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <tr>
                      <th className="px-gutter-md py-3 text-label-md">Name</th>
                      <th className="px-gutter-md py-3 text-label-md">Email</th>
                      <th className="px-gutter-md py-3 text-label-md">Role</th>
                      <th className="px-gutter-md py-3 text-label-md">Status</th>
                      <th className="px-gutter-md py-3 text-label-md text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {users.map((u) => (
                      <tr key={u._id} className={u.status !== 'active' ? 'opacity-60' : ''}>
                        <td className="px-gutter-md py-3 font-medium">{u.name}</td>
                        <td className="px-gutter-md py-3">{u.email}</td>
                        <td className="px-gutter-md py-3">{ROLE_LABELS[u.role] ?? u.role}</td>
                        <td className="px-gutter-md py-3">{u.status === 'active' ? 'Active' : 'Switched off'}</td>
                        <td className="px-gutter-md py-3 text-right whitespace-nowrap">
                          {u._id !== authUser?.id && (
                            <>
                              <button
                                type="button"
                                onClick={() => void sendNewLink(u)}
                                disabled={u.status !== 'active'}
                                className="text-label-md text-light-primary dark:text-dark-primary hover:underline mr-gutter-md disabled:opacity-40"
                              >
                                New password link
                              </button>
                              <button
                                type="button"
                                onClick={() => void toggleUser(u)}
                                className="text-label-md text-light-error dark:text-dark-error hover:underline"
                              >
                                {u.status === 'active' ? 'Switch off' : 'Switch on'}
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                    {users.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-gutter-md py-6 text-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          No logins yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {section === 'reports' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                <div>
                  <h3 className="font-headline text-title-md">Download Excel</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    All bungalows are listed 1, 2, 3 … in rows. Each month shows the amount and the date of cash given.
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-gutter-md">
                  <label className="flex flex-col gap-1">
                    <span className="text-label-md">Year</span>
                    <input
                      type="number"
                      min={2000}
                      max={2100}
                      value={exportYear}
                      onChange={(e) => setExportYear(Number(e.target.value))}
                      className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-label-md">Month (for the expense sheet)</span>
                    <input
                      type="month"
                      value={exportMonth}
                      onChange={(e) => setExportMonth(e.target.value)}
                      className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-gutter-sm">
                  <button type="button" onClick={() => void exportExcel('all')} className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md disabled:opacity-60">
                    Export All (3 sheets)
                  </button>
                  <button type="button" onClick={() => void exportExcel('maintenance')} className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md">
                    Maintenance Collection
                  </button>
                  <button type="button" onClick={() => void exportExcel('expenses')} className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md">
                    Monthly Expense
                  </button>
                  <button type="button" onClick={() => void exportExcel('balance')} className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md">
                    Account Balance
                  </button>
                </div>
                {authUser?.permissions.includes('accounts:write') && (
                  <form onSubmit={saveOpeningBalance} className="flex flex-wrap items-end gap-gutter-md pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
                    <label className="flex flex-col gap-1">
                      <span className="text-label-md">Opening balance (₹ cash in hand)</span>
                      <input type="number" value={openingAmount} onChange={(e) => setOpeningAmount(e.target.value)} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-label-md">At the start of month</span>
                      <input type="month" value={openingMonth} onChange={(e) => setOpeningMonth(e.target.value)} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" />
                    </label>
                    <button type="submit" disabled={busy} className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md disabled:opacity-60">
                      Save Opening Balance
                    </button>
                  </form>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <h2 className="font-headline text-title-lg">Reports &amp; Society Audit Log</h2>
                <button
                  type="button"
                  onClick={exportLedgerCsv}
                  className="px-gutter-md py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md"
                >
                  Download Audit CSV
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg">
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Net Monthly Surplus
                  </p>
                  <p className="font-headline text-headline-md tabular-nums mt-1">
                    ₹{(totalCollection - totalExpenses).toLocaleString('en-IN')}
                  </p>
                </article>
                <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg">
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Collection Efficiency
                  </p>
                  <p className="font-headline text-headline-md tabular-nums mt-1">{collectionPct}%</p>
                </article>
                <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg">
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Complaint Resolution Rate
                  </p>
                  <p className="font-headline text-headline-md tabular-nums mt-1">
                    {Math.round(
                      ((complaints.length - openComplaints.length) / Math.max(1, complaints.length)) * 100
                    )}
                    %
                  </p>
                </article>
              </div>

              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg">
                <h3 className="font-headline text-title-md mb-3">Society Audit Trail</h3>
                <ul className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {auditEvents.map((ev) => (
                    <li key={ev.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-body-sm">
                      <div>
                        <p className="font-medium text-light-on-surface dark:text-dark-on-surface">{ev.action}</p>
                        <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {ev.actor}
                        </p>
                      </div>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {ev.timestamp}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Dock */}
      <nav
        aria-label="Mobile Admin Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-20 h-16 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-t border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-5"
      >
        {(
          [
            { id: 'overview', label: 'Home', icon: 'dashboard' },
            { id: 'payments', label: 'Billing', icon: 'payments' },
            { id: 'members', label: 'Members', icon: 'group' },
            { id: 'users', label: 'Users', icon: 'manage_accounts' },
            { id: 'reports', label: 'Excel', icon: 'analytics' },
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

      {/* Modals */}
      <ReceiptModal payment={selectedReceipt} onClose={() => setSelectedReceipt(null)} />

      <Modal
        open={addUserOpen}
        onClose={() => setAddUserOpen(false)}
        title="Add Login"
        subtitle="The person gets a one-time link to set their own password."
      >
        <form onSubmit={handleAddUserSubmit} className="flex flex-col gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Name</span>
            <input type="text" required minLength={2} value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Email</span>
            <input type="email" required value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Role</span>
            <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              {roleOptions.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </label>
          {newUser.role === 'treasurer' && (
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              The Treasurer is the only role that can receive cash and make receipts.
            </p>
          )}
          <div className="flex justify-end gap-gutter-sm mt-2">
            <button type="button" onClick={() => setAddUserOpen(false)} className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md disabled:opacity-60">
              Create Login
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!invite}
        onClose={() => setInvite(null)}
        title="Send this link to the person"
        subtitle={invite ? `Login for ${invite.name}. Email is not set up, so please send the link yourself (for example on WhatsApp). It works once and expires in 48 hours.` : ''}
      >
        <div className="flex flex-col gap-gutter-sm">
          <input readOnly value={invite?.link ?? ''} onFocus={(e) => e.currentTarget.select()} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" />
          <div className="flex justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => {
                if (invite) void navigator.clipboard.writeText(invite.link).then(() => showToast('Link copied.'));
              }}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md disabled:opacity-60"
            >
              Copy Link
            </button>
            <button type="button" onClick={() => setInvite(null)} className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md">
              Done
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        title="Create Monthly Maintenance Bills"
        subtitle="One bill for every active member. Running it twice never makes duplicates."
      >
        <form onSubmit={handleGenerateBillsSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="text-label-md">Month</span>
            <input
              type="month"
              value={billPeriod}
              onChange={(e) => setBillPeriod(e.target.value)}
              required
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <div className="p-3 rounded bg-light-surface-container-low dark:bg-dark-surface-container text-body-sm flex justify-between">
            <span>Maintenance per bungalow ({members.length} members)</span>
            <span className="font-headline font-semibold tabular-nums">₹{monthlyAmount.toLocaleString('en-IN')}</span>
          </div>
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Last date to pay is the 10th. No late fee is added.
          </p>
          <div className="flex justify-end gap-gutter-sm">
            <button type="button" onClick={() => setGenerateOpen(false)} className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md disabled:opacity-60">
              Create Bills
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={addMemberOpen}
        onClose={() => setAddMemberOpen(false)}
        title="Register New Bungalow Member"
      >
        <form onSubmit={handleAddMemberSubmit} className="flex flex-col gap-gutter-sm">
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Full Name</span>
              <input
                type="text"
                required
                value={newMember.name}
                onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Bungalow No.</span>
              <input
                type="text"
                required
                placeholder="e.g. C-11"
                value={newMember.unit}
                onChange={(e) => setNewMember({ ...newMember, unit: e.target.value })}
                className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Lane</span>
              <select
                value={newMember.lane}
                onChange={(e) => setNewMember({ ...newMember, lane: e.target.value })}
                className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              >
                <option>A-Lane</option>
                <option>B-Lane</option>
                <option>C-Lane</option>
                <option>D-Lane</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Vehicle Reg.</span>
              <input
                type="text"
                placeholder="GJ-01-XX-0000"
                value={newMember.vehicleNumber}
                onChange={(e) => setNewMember({ ...newMember, vehicleNumber: e.target.value })}
                className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              />
            </label>
          </div>
          <label className="flex items-center gap-2 text-body-sm">
            <input
              type="checkbox"
              checked={newMember.createLogin}
              onChange={(e) => setNewMember({ ...newMember, createLogin: e.target.checked })}
            />
            Create a login for this member (needs email; they get a link to set a password)
          </label>
          <div className="flex justify-end gap-gutter-sm mt-2">
            <button
              type="button"
              onClick={() => setAddMemberOpen(false)}
              className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md disabled:opacity-60"
            >
              Save Member
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={recordPayOpen}
        onClose={() => setRecordPayOpen(false)}
        title="Record Cash Payment"
        subtitle="Choose the unpaid bill. The full amount is received in cash and a numbered receipt is created."
      >
        <form onSubmit={handleRecordOfflineSubmit} className="flex flex-col gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Unpaid bill</span>
            <select
              required
              value={payBillId}
              onChange={(e) => setPayBillId(e.target.value)}
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            >
              <option value="">Select bungalow…</option>
              {payments
                .filter((p) => p.status !== 'Verified')
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.unit} · {p.memberName} · {p.period} · ₹{p.amount.toLocaleString('en-IN')}
                    {p.status === 'Overdue' ? ' (overdue)' : ''}
                  </option>
                ))}
            </select>
          </label>
          <div className="flex justify-end gap-gutter-sm mt-2">
            <button type="button" onClick={() => setRecordPayOpen(false)} className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy || !payBillId} className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md disabled:opacity-60">
              Receive Cash &amp; Make Receipt
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={addExpenseOpen}
        onClose={() => setAddExpenseOpen(false)}
        title="Add Expense &amp; Bill"
        subtitle="Every member of the society can see this expense, the explanation and the bill."
      >
        <form onSubmit={handleAddExpenseSubmit} className="flex flex-col gap-gutter-sm">
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Date</span>
              <input type="date" required value={newExpense.date} max={todayIso()} onChange={(e) => setNewExpense({ ...newExpense, date: e.target.value })} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Amount (₹)</span>
              <input type="number" required min={1} value={newExpense.amount || ''} onChange={(e) => setNewExpense({ ...newExpense, amount: Number(e.target.value) })} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Category</span>
            <select value={newExpense.category} onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              <option>Security</option>
              <option>Water &amp; Utilities</option>
              <option>Electricity</option>
              <option>Gardening</option>
              <option>Repairs &amp; Maintenance</option>
              <option>Cleaning</option>
              <option>Festival &amp; Events</option>
              <option>Administration</option>
              <option>Other</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Paid to (vendor / person)</span>
            <input type="text" required value={newExpense.vendor} onChange={(e) => setNewExpense({ ...newExpense, vendor: e.target.value })} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Explanation for members</span>
            <textarea required rows={3} value={newExpense.description} onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })} className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Bill (photo or PDF, max 3 MB)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              onChange={(e) => setNewExpense({ ...newExpense, file: e.target.files?.[0] ?? null })}
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <div className="flex justify-end gap-gutter-sm mt-2">
            <button type="button" onClick={() => setAddExpenseOpen(false)} className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md disabled:opacity-60">
              Save Expense
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Add Many Members at Once"
        subtitle="One member per line: bungalow number, name, phone (phone is optional)."
      >
        <form onSubmit={handleImportSubmit} className="flex flex-col gap-gutter-sm">
          <textarea
            rows={10}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={'1, Ramesh Patel, 9825012345\n2, Suresh Shah\n3, Meena Desai, 9825099999'}
            className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
          />
          <div className="flex justify-end gap-gutter-sm">
            <button type="button" onClick={() => setImportOpen(false)} className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md disabled:opacity-60">
              Add Members
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={addMeetingOpen}
        onClose={() => setAddMeetingOpen(false)}
        title="Schedule Society Meeting"
      >
        <form onSubmit={handleScheduleMeetingSubmit} className="flex flex-col gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Meeting Title</span>
            <input
              type="text"
              required
              value={newMeeting.title}
              onChange={(e) => setNewMeeting({ ...newMeeting, title: e.target.value })}
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Date &amp; Time</span>
            <input
              type="text"
              required
              value={newMeeting.dateTime}
              onChange={(e) => setNewMeeting({ ...newMeeting, dateTime: e.target.value })}
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Venue</span>
            <input
              type="text"
              required
              value={newMeeting.venue}
              onChange={(e) => setNewMeeting({ ...newMeeting, venue: e.target.value })}
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Agenda Items (one per line)</span>
            <textarea
              rows={3}
              value={newMeeting.agendaText}
              onChange={(e) => setNewMeeting({ ...newMeeting, agendaText: e.target.value })}
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <div className="flex justify-end gap-gutter-sm mt-2">
            <button
              type="button"
              onClick={() => setAddMeetingOpen(false)}
              className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
            >
              Schedule Meeting
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={addNoticeOpen}
        onClose={() => setAddNoticeOpen(false)}
        title="Publish Society Notice"
      >
        <form onSubmit={handlePublishNoticeSubmit} className="flex flex-col gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Notice Type</span>
            <select
              value={newNotice.tag}
              onChange={(e) =>
                setNewNotice({ ...newNotice, tag: e.target.value as typeof newNotice.tag })
              }
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            >
              <option>Important Notice</option>
              <option>AGM &amp; Voting</option>
              <option>Circular</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Headline</span>
            <input
              type="text"
              required
              value={newNotice.title}
              onChange={(e) => setNewNotice({ ...newNotice, title: e.target.value })}
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Details</span>
            <textarea
              rows={3}
              required
              value={newNotice.body}
              onChange={(e) => setNewNotice({ ...newNotice, body: e.target.value })}
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <div className="flex justify-end gap-gutter-sm mt-2">
            <button
              type="button"
              onClick={() => setAddNoticeOpen(false)}
              className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
            >
              Publish
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
