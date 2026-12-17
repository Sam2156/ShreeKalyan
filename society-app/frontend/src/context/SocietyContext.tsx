import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, AuthUser, loginRequest, logoutRequest, openProtectedFile, refreshSession, setAccessToken } from '../lib/api';
import {
  INITIAL_AUDIT_EVENTS,
  INITIAL_BACKUPS,
  INITIAL_COMPLAINTS,
  INITIAL_EXPENSES,
  INITIAL_MEETINGS,
  INITIAL_MEMBERS,
  INITIAL_NOTICES,
  INITIAL_PAYMENTS,
  INITIAL_SOCIETIES,
  INITIAL_VISITORS,
} from '../data/initialData';
import {
  AuditEvent,
  BackupSnapshot,
  ComplaintRecord,
  ExpenseRecord,
  MeetingRecord,
  MemberRecord,
  NoticeRecord,
  PaymentRecord,
  SocietyTenant,
  UserRole,
  VisitorPass,
} from '../types';

interface SocietyContextValue {
  isDark: boolean;
  toggleTheme: () => void;
  isAuthenticated: boolean;
  currentRole: UserRole;
  selectedSociety: string;
  authLoading: boolean;
  authUser: AuthUser | null;
  login: (email: string, password: string, portal: UserRole) => Promise<void>;
  signOut: () => void;
  switchRole: (role: UserRole) => void;

  members: MemberRecord[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  complaints: ComplaintRecord[];
  notices: NoticeRecord[];
  meetings: MeetingRecord[];
  visitors: VisitorPass[];
  societies: SocietyTenant[];
  auditEvents: AuditEvent[];
  backups: BackupSnapshot[];
  securityAlertsCount: number;
  monthlyAmount: number;
  activePeriod: string; // YYYY-MM shown on the dashboards
  dataLoading: boolean;
  dataError: string;
  refreshData: () => Promise<void>;

  recordCashPayment: (billId: string, note?: string) => Promise<PaymentRecord>;
  reversePayment: (billId: string, reason: string) => Promise<void>;
  generateMonthlyBills: (period: string) => Promise<{ created: number; alreadyExisted: number }>;
  addMember: (member: Omit<MemberRecord, 'id' | 'memberCode' | 'verified'> & { createLogin?: boolean }) => Promise<string | undefined>;
  importMembers: (rows: { unit: string; name: string; phone?: string; email?: string }[]) => Promise<{ created: number; skipped: string[] }>;
  addExpense: (expense: {
    date: string; // YYYY-MM-DD
    category: string;
    vendor: string;
    description: string;
    amount: number;
    ledgerAccount?: string;
    file?: File | null;
  }) => Promise<void>;
  openExpenseBill: (expenseId: string) => Promise<void>;
  reverseExpense: (expenseId: string, reason: string) => Promise<void>;
  raiseComplaint: (payload: {
    title: string;
    category: string;
    priority: 'High' | 'Medium' | 'Low';
    description: string;
    reportedBy: string;
    unit: string;
  }) => void;
  updateComplaint: (id: string, status: ComplaintRecord['status'], assignedTo?: string) => void;
  castVote: (meetingId: string, choice: 'For' | 'Against' | 'Abstain') => void;
  scheduleMeeting: (payload: { title: string; dateTime: string; venue: string; agenda: string[] }) => void;
  createVisitorPass: (payload: { visitorName: string; purpose: VisitorPass['purpose']; unit: string; vehicle?: string }) => VisitorPass;
  updateVisitorStatus: (id: string, status: VisitorPass['status']) => void;
  markNoticesRead: () => void;
  publishNotice: (payload: { tag: NoticeRecord['tag']; title: string; body: string }) => void;
  registerSociety: (payload: {
    name: string;
    regNo: string;
    city: string;
    units: number;
    adminName: string;
    adminEmail: string;
  }) => void;
  approveSociety: (id: string) => void;
  toggleSocietyStatus: (id: string) => void;
  runBackupSnapshot: () => void;
  clearSecurityAlerts: () => void;
  resetDemoData: () => void;
}

const STORAGE_KEY = 'kalyan_societyos_state_v1';

const SocietyContext = createContext<SocietyContextValue | undefined>(undefined);

interface PersistedState {
  isDark: boolean;
  isAuthenticated: boolean;
  currentRole: UserRole;
  selectedSociety: string;
  members: MemberRecord[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  complaints: ComplaintRecord[];
  notices: NoticeRecord[];
  meetings: MeetingRecord[];
  visitors: VisitorPass[];
  societies: SocietyTenant[];
  auditEvents: AuditEvent[];
  backups: BackupSnapshot[];
  securityAlertsCount: number;
}

const getInitialState = (): PersistedState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        isDark: Boolean(parsed.isDark),
        isAuthenticated: false, // always verified by the server, never from localStorage
        currentRole: parsed.currentRole || 'Society Admin',
        selectedSociety: parsed.selectedSociety || 'Shree Kalyan Bungalows Co-op Housing Society',
        members: parsed.members?.length ? parsed.members : INITIAL_MEMBERS,
        payments: parsed.payments?.length ? parsed.payments : INITIAL_PAYMENTS,
        expenses: parsed.expenses?.length ? parsed.expenses : INITIAL_EXPENSES,
        complaints: parsed.complaints?.length ? parsed.complaints : INITIAL_COMPLAINTS,
        notices: parsed.notices?.length ? parsed.notices : INITIAL_NOTICES,
        meetings: parsed.meetings?.length ? parsed.meetings : INITIAL_MEETINGS,
        visitors: parsed.visitors?.length ? parsed.visitors : INITIAL_VISITORS,
        societies: parsed.societies?.length ? parsed.societies : INITIAL_SOCIETIES,
        auditEvents: parsed.auditEvents?.length ? parsed.auditEvents : INITIAL_AUDIT_EVENTS,
        backups: parsed.backups?.length ? parsed.backups : INITIAL_BACKUPS,
        securityAlertsCount:
          typeof parsed.securityAlertsCount === 'number' ? parsed.securityAlertsCount : 2,
      };
    }
  } catch {
    // ignore corrupted localStorage
  }
  return {
    isDark: false,
    isAuthenticated: false,
    currentRole: 'Society Admin',
    selectedSociety: 'Shree Kalyan Bungalows Co-op Housing Society',
    members: INITIAL_MEMBERS,
    payments: INITIAL_PAYMENTS,
    expenses: INITIAL_EXPENSES,
    complaints: INITIAL_COMPLAINTS,
    notices: INITIAL_NOTICES,
    meetings: INITIAL_MEETINGS,
    visitors: INITIAL_VISITORS,
    societies: INITIAL_SOCIETIES,
    auditEvents: INITIAL_AUDIT_EVENTS,
    backups: INITIAL_BACKUPS,
    securityAlertsCount: 2,
  };
};

const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });

// Server shapes -> the shapes the screens already use.
/* eslint-disable @typescript-eslint/no-explicit-any */
const toPayment = (b: any, dueDay: number): PaymentRecord => {
  const paid = b.status === 'paid';
  const mon = new Date(`${b.period}-01T00:00:00Z`).toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' });
  return {
    id: b._id,
    receiptId: b.receiptNo || b.billNo,
    billNo: b.billNo,
    period: b.periodLabel,
    periodKey: b.period,
    memberName: b.memberName,
    unit: b.unit,
    mode: paid ? 'Cash' : 'Pending',
    amount: b.amount,
    status: paid ? 'Verified' : b.displayStatus === 'overdue' ? 'Overdue' : 'Unpaid',
    paidAt: paid ? fmtDateTime(b.paidAt) : `Due ${dueDay} ${mon}`,
    receivedBy: b.receivedByName,
    baseAmount: b.amount,
    sinkingFund: 0,
    lateFee: 0,
  };
};
const toMember = (m: any): MemberRecord => ({
  id: m._id, memberCode: m.memberCode, name: m.name, unit: m.unit, lane: m.lane || '',
  occupancy: m.occupancy, plotAreaSqFt: m.plotAreaSqFt || 0, parkingSlots: m.parkingSlots || '',
  familyCount: m.familyCount ?? 1, vehicleNumber: m.vehicleNumber || '', phone: m.phone || '',
  email: m.email || '', verified: m.verified,
});
const toExpense = (e: any): ExpenseRecord => ({
  id: e._id, voucherNo: e.voucherNo, date: fmtDate(e.date), category: e.category, vendor: e.vendor,
  description: e.description, amount: e.amount, ledgerAccount: e.ledgerAccount || '',
  approvedBy: e.approvedBy || '', hasBill: !!e.attachment?.id, billName: e.attachment?.filename,
  reversed: e.status === 'reversed',
});
const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(new Error('Could not read the file'));
    r.readAsDataURL(file);
  });
/* eslint-enable @typescript-eslint/no-explicit-any */

const thisPeriod = () => {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

export const SocietyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(getInitialState);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.isDark);
  }, [state.isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const toggleTheme = () => {
    setState((prev) => ({ ...prev, isDark: !prev.isDark }));
  };

  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  const applyUser = (user: AuthUser) => {
    setAuthUser(user);
    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      currentRole: user.portal,
      selectedSociety: user.society?.name ?? 'Platform Super Admin Console',
    }));
  };

  // Restore the session from the HttpOnly refresh cookie when the page loads.
  useEffect(() => {
    let alive = true;
    refreshSession().then((user) => {
      if (!alive) return;
      if (user) applyUser(user);
      setAuthLoading(false);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async (email: string, password: string, portal: UserRole) => {
    const user = await loginRequest(email, password, portal);
    applyUser(user);
  };

  const signOut = () => {
    void logoutRequest();
    setAccessToken(null);
    setLive({ members: [], payments: [], expenses: [] });
    setAuthUser(null);
    setState((prev) => ({ ...prev, isAuthenticated: false }));
  };

  // Role is decided by the server at login; client-side role switching is disabled.
  const switchRole = (_role: UserRole) => {};

  // ---- Real data (members, bills, cash receipts, expenses) from the server. Never saved in the browser. ----
  const [live, setLive] = useState<{ members: MemberRecord[]; payments: PaymentRecord[]; expenses: ExpenseRecord[] }>({
    members: [], payments: [], expenses: [],
  });
  const [monthlyAmount, setMonthlyAmount] = useState<number>(1500);
  const [dueDay, setDueDay] = useState<number>(10);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState('');

  const loadData = async (user: AuthUser | null) => {
    if (!user?.society) {
      setLive({ members: [], payments: [], expenses: [] });
      return;
    }
    setDataLoading(true);
    setDataError('');
    try {
      const can = (p: string) => user.permissions.includes(p);
      const [soc, mem, bills, exp] = await Promise.all([
        api<{ society: { maintenanceAmount: number; dueDay: number } }>('/society'),
        can('members:read')
          ? api<{ members: unknown[] }>('/members')
          : api<{ member: unknown }>('/members/me').then((r) => ({ members: [r.member] })).catch(() => ({ members: [] })),
        can('maintenance:read') ? api<{ bills: unknown[] }>('/bills') : api<{ bills: unknown[] }>('/bills/mine'),
        api<{ expenses: unknown[] }>('/expenses'),
      ]);
      setMonthlyAmount(soc.society.maintenanceAmount);
      setDueDay(soc.society.dueDay);
      setLive({
        members: mem.members.map(toMember),
        payments: bills.bills.map((b) => toPayment(b, soc.society.dueDay)),
        expenses: exp.expenses.map(toExpense),
      });
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Could not load data');
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (authUser) void loadData(authUser);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser?.id]);

  const refreshData = () => loadData(authUser);

  const recordCashPayment = async (billId: string, note?: string) => {
    const r = await api<{ bill: unknown }>(`/bills/${billId}/pay`, { method: 'POST', body: JSON.stringify(note ? { note } : {}) });
    await loadData(authUser);
    return toPayment(r.bill, dueDay);
  };

  const reversePayment = async (billId: string, reason: string) => {
    await api(`/bills/${billId}/reverse`, { method: 'POST', body: JSON.stringify({ reason }) });
    await loadData(authUser);
  };

  const generateMonthlyBills = async (period: string) => {
    const r = await api<{ created: number; alreadyExisted: number }>('/bills/generate', {
      method: 'POST', body: JSON.stringify({ period }),
    });
    await loadData(authUser);
    return r;
  };

  const addMember: SocietyContextValue['addMember'] = async (member) => {
    const r = await api<{ inviteLink?: string }>('/members', { method: 'POST', body: JSON.stringify(member) });
    await loadData(authUser);
    return r.inviteLink; // set only when email is not set up, so the Treasurer can hand the link over
  };

  const importMembers: SocietyContextValue['importMembers'] = async (rows) => {
    const r = await api<{ created: number; skipped: string[] }>('/members/bulk', { method: 'POST', body: JSON.stringify({ rows }) });
    await loadData(authUser);
    return r;
  };

  const addExpense: SocietyContextValue['addExpense'] = async ({ file, ...expense }) => {
    const body: Record<string, unknown> = { ...expense };
    if (file) body.attachment = { filename: file.name, dataBase64: await toBase64(file) };
    await api('/expenses', { method: 'POST', body: JSON.stringify(body) });
    await loadData(authUser);
  };

  const openExpenseBill = (expenseId: string) => openProtectedFile(`/expenses/${expenseId}/attachment`);

  const reverseExpense = async (expenseId: string, reason: string) => {
    await api(`/expenses/${expenseId}/reverse`, { method: 'POST', body: JSON.stringify({ reason }) });
    await loadData(authUser);
  };

  const periodsWithBills = [...new Set(live.payments.map((p) => p.periodKey).filter(Boolean))].sort().reverse() as string[];
  const nowPeriod = thisPeriod();
  const activePeriod = periodsWithBills.includes(nowPeriod) ? nowPeriod : periodsWithBills[0] ?? nowPeriod;

  const raiseComplaint: SocietyContextValue['raiseComplaint'] = (payload) => {
    setState((prev) => {
      const ticketNo = `TKT-2026-${110 + prev.complaints.length}`;
      const newComplaint: ComplaintRecord = {
        id: `cmp-${Date.now()}`,
        ticketNo,
        title: payload.title,
        category: payload.category,
        reportedBy: payload.reportedBy,
        unit: payload.unit,
        assignedTo: 'Unassigned',
        priority: payload.priority,
        status: 'Open',
        createdAt: '15 Dec 2026',
        description: payload.description,
      };
      return { ...prev, complaints: [newComplaint, ...prev.complaints] };
    });
  };

  const updateComplaint = (id: string, status: ComplaintRecord['status'], assignedTo?: string) => {
    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === id ? { ...c, status, assignedTo: assignedTo ?? c.assignedTo } : c
      ),
    }));
  };

  const castVote = (meetingId: string, choice: 'For' | 'Against' | 'Abstain') => {
    setState((prev) => ({
      ...prev,
      meetings: prev.meetings.map((m) => {
        if (m.id !== meetingId || m.memberVote) return m;
        return {
          ...m,
          memberVote: choice,
          votesFor: (m.votesFor ?? 0) + (choice === 'For' ? 1 : 0),
          votesAgainst: (m.votesAgainst ?? 0) + (choice === 'Against' ? 1 : 0),
          votesAbstain: (m.votesAbstain ?? 0) + (choice === 'Abstain' ? 1 : 0),
        };
      }),
    }));
  };

  const scheduleMeeting: SocietyContextValue['scheduleMeeting'] = (payload) => {
    setState((prev) => {
      const newMeeting: MeetingRecord = {
        id: `mtg-${Date.now()}`,
        title: payload.title,
        dateTime: payload.dateTime,
        venue: payload.venue,
        confirmedCount: 1,
        totalInvited: 15,
        agenda: payload.agenda,
      };
      return { ...prev, meetings: [newMeeting, ...prev.meetings] };
    });
  };

  const createVisitorPass: SocietyContextValue['createVisitorPass'] = (payload) => {
    const passCode = String(Math.floor(100000 + Math.random() * 900000));
    const newPass: VisitorPass = {
      id: `vis-${Date.now()}`,
      visitorName: payload.visitorName,
      purpose: payload.purpose,
      unit: payload.unit,
      passCode,
      status: 'Pre-Approved',
      time: 'Today, Pre-Approved',
      vehicle: payload.vehicle,
    };
    setState((prev) => ({ ...prev, visitors: [newPass, ...prev.visitors] }));
    return newPass;
  };

  const updateVisitorStatus = (id: string, status: VisitorPass['status']) => {
    setState((prev) => ({
      ...prev,
      visitors: prev.visitors.map((v) => (v.id === id ? { ...v, status } : v)),
    }));
  };

  const markNoticesRead = () => {
    setState((prev) => ({
      ...prev,
      notices: prev.notices.map((n) => ({ ...n, unread: false })),
    }));
  };

  const publishNotice: SocietyContextValue['publishNotice'] = (payload) => {
    setState((prev) => {
      const newNotice: NoticeRecord = {
        id: `not-${Date.now()}`,
        tag: payload.tag,
        date: '15 Dec 2026',
        title: payload.title,
        body: payload.body,
        unread: true,
      };
      return { ...prev, notices: [newNotice, ...prev.notices] };
    });
  };

  const registerSociety: SocietyContextValue['registerSociety'] = (payload) => {
    setState((prev) => {
      const newSoc: SocietyTenant = {
        id: `soc-${Date.now()}`,
        name: payload.name,
        regNo: payload.regNo,
        city: payload.city,
        units: payload.units,
        membersCount: payload.units * 3,
        monthlyVolumeLakhs: Number((payload.units * 0.045).toFixed(2)),
        status: 'Pending KYC',
        adminName: payload.adminName,
        adminEmail: payload.adminEmail,
        mfaEnabled: false,
      };
      const audit: AuditEvent = {
        id: `aud-${Date.now()}`,
        timestamp: '15 Dec 2026, Just now',
        actor: 'Vikram Parekh (Super Admin)',
        tenant: payload.name,
        action: `Registered new society tenant: ${payload.name} (${payload.units} units)`,
        severity: 'info',
      };
      return {
        ...prev,
        societies: [newSoc, ...prev.societies],
        auditEvents: [audit, ...prev.auditEvents],
      };
    });
  };

  const approveSociety = (id: string) => {
    setState((prev) => {
      const target = prev.societies.find((s) => s.id === id);
      const societies = prev.societies.map((s) =>
        s.id === id ? { ...s, status: 'Active' as const, mfaEnabled: true } : s
      );
      const audit: AuditEvent = {
        id: `aud-${Date.now()}`,
        timestamp: '15 Dec 2026, Just now',
        actor: 'Vikram Parekh (Super Admin)',
        tenant: target?.name ?? 'Tenant',
        action: `KYC approved & tenant activated: ${target?.name ?? id}`,
        severity: 'info',
      };
      return { ...prev, societies, auditEvents: [audit, ...prev.auditEvents] };
    });
  };

  const toggleSocietyStatus = (id: string) => {
    setState((prev) => ({
      ...prev,
      societies: prev.societies.map((s) =>
        s.id === id
          ? { ...s, status: s.status === 'Active' ? 'Suspended' : 'Active' }
          : s
      ),
    }));
  };

  const runBackupSnapshot = () => {
    setState((prev) => {
      const snap: BackupSnapshot = {
        id: `bkp-${Date.now()}`,
        timestamp: '15 Dec 2026, Manual Snapshot',
        size: '1.43 GB',
        encryption: 'AES-256 encrypted',
        status: 'Healthy',
      };
      const audit: AuditEvent = {
        id: `aud-${Date.now()}`,
        timestamp: '15 Dec 2026, Just now',
        actor: 'Vikram Parekh (Super Admin)',
        tenant: 'Platform Infrastructure',
        action: 'Triggered on-demand AES-256 encrypted multi-tenant backup',
        severity: 'info',
      };
      return {
        ...prev,
        backups: [snap, ...prev.backups],
        auditEvents: [audit, ...prev.auditEvents],
      };
    });
  };

  const clearSecurityAlerts = () => {
    setState((prev) => {
      const audit: AuditEvent = {
        id: `aud-${Date.now()}`,
        timestamp: '15 Dec 2026, Just now',
        actor: 'Vikram Parekh (Super Admin)',
        tenant: 'Platform Gateway',
        action: 'Acknowledged & mitigated IP rate-limit security alerts',
        severity: 'info',
      };
      return {
        ...prev,
        securityAlertsCount: 0,
        auditEvents: [audit, ...prev.auditEvents],
      };
    });
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState((prev) => ({
      ...getInitialState(),
      isDark: prev.isDark,
      isAuthenticated: prev.isAuthenticated,
      currentRole: prev.currentRole,
    }));
  };

  return (
    <SocietyContext.Provider
      value={{
        isDark: state.isDark,
        toggleTheme,
        isAuthenticated: state.isAuthenticated,
        currentRole: state.currentRole,
        selectedSociety: state.selectedSociety,
        authLoading,
        authUser,
        login,
        signOut,
        switchRole,
        members: live.members,
        payments: live.payments,
        expenses: live.expenses,
        complaints: state.complaints,
        notices: state.notices,
        meetings: state.meetings,
        visitors: state.visitors,
        societies: state.societies,
        auditEvents: state.auditEvents,
        backups: state.backups,
        securityAlertsCount: state.securityAlertsCount,
        monthlyAmount,
        activePeriod,
        dataLoading,
        dataError,
        refreshData,
        recordCashPayment,
        reversePayment,
        generateMonthlyBills,
        addMember,
        importMembers,
        addExpense,
        openExpenseBill,
        reverseExpense,
        raiseComplaint,
        updateComplaint,
        castVote,
        scheduleMeeting,
        createVisitorPass,
        updateVisitorStatus,
        markNoticesRead,
        publishNotice,
        registerSociety,
        approveSociety,
        toggleSocietyStatus,
        runBackupSnapshot,
        clearSecurityAlerts,
        resetDemoData,
      }}
    >
      {children}
    </SocietyContext.Provider>
  );
};

export const useSociety = () => {
  const ctx = useContext(SocietyContext);
  if (!ctx) throw new Error('useSociety must be used inside SocietyProvider');
  return ctx;
};
