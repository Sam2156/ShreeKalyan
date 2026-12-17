export type UserRole = 'Society Admin' | 'Member' | 'Super Admin';

export type AdminSection =
  | 'overview'
  | 'members'
  | 'maintenance'
  | 'payments'
  | 'accounting'
  | 'complaints'
  | 'meetings'
  | 'visitors'
  | 'users'
  | 'reports';

export type MemberSection =
  | 'home'
  | 'bills'
  | 'complaints'
  | 'notices'
  | 'meetings'
  | 'visitors'
  | 'expenses';

export type SuperAdminSection =
  | 'amount'
  | 'platform'
  | 'societies'
  | 'approvals'
  | 'admins'
  | 'audit'
  | 'backups';

export interface MemberRecord {
  id: string;
  memberCode: string;
  name: string;
  unit: string;
  lane: string;
  occupancy: 'Owner Occupied' | 'Tenant Occupied' | 'Vacant';
  plotAreaSqFt: number;
  parkingSlots: string;
  familyCount: number;
  vehicleNumber: string;
  phone: string;
  email: string;
  verified: boolean;
}

export interface PaymentRecord {
  id: string;
  receiptId: string;
  period: string;
  memberName: string;
  unit: string;
  mode: string;
  amount: number;
  status: 'Verified' | 'Unpaid' | 'Overdue';
  paidAt: string;
  periodKey?: string; // YYYY-MM
  billNo?: string;
  receivedBy?: string;
  baseAmount: number;
  sinkingFund: number;
  lateFee: number;
}

export interface ExpenseRecord {
  id: string;
  voucherNo: string;
  date: string;
  category: string;
  vendor: string;
  description: string;
  amount: number;
  ledgerAccount: string;
  approvedBy: string;
  hasBill?: boolean;
  billName?: string;
  reversed?: boolean;
}

export interface ComplaintRecord {
  id: string;
  ticketNo: string;
  title: string;
  category: string;
  reportedBy: string;
  unit: string;
  assignedTo: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Open' | 'In Progress' | 'Resolved';
  createdAt: string;
  description: string;
}

export interface NoticeRecord {
  id: string;
  tag: 'Important Notice' | 'AGM & Voting' | 'Circular';
  date: string;
  title: string;
  body: string;
  unread: boolean;
}

export interface MeetingRecord {
  id: string;
  title: string;
  dateTime: string;
  venue: string;
  confirmedCount: number;
  totalInvited: number;
  agenda: string[];
  hasVote?: boolean;
  voteQuestion?: string;
  voteDeadline?: string;
  votesFor?: number;
  votesAgainst?: number;
  votesAbstain?: number;
  memberVote?: 'For' | 'Against' | 'Abstain' | null;
}

export interface VisitorPass {
  id: string;
  visitorName: string;
  purpose: 'Guest' | 'Delivery' | 'Maintenance' | 'Cab';
  unit: string;
  passCode: string;
  status: 'Inside' | 'Pre-Approved' | 'Checked Out';
  time: string;
  vehicle?: string;
}

export interface SocietyTenant {
  id: string;
  name: string;
  regNo: string;
  city: string;
  units: number;
  membersCount: number;
  monthlyVolumeLakhs: number;
  status: 'Active' | 'Pending KYC' | 'Suspended';
  adminName: string;
  adminEmail: string;
  mfaEnabled: boolean;
  hasCrest?: boolean;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  tenant: string;
  action: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface BackupSnapshot {
  id: string;
  timestamp: string;
  size: string;
  encryption: string;
  status: 'Healthy' | 'Verifying';
}
