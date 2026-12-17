import React, { useMemo, useState } from 'react';
import { Modal } from '../components/Modal';
import { ReceiptModal } from '../components/ReceiptModal';
import { SocietyCrest } from '../components/SocietyCrest';
import { useSociety } from '../context/SocietyContext';
import { MemberSection, PaymentRecord, UserRole } from '../types';

const NAV_ITEMS: { id: MemberSection; label: string; icon: string }[] = [
  { id: 'home', label: 'My Bungalow', icon: 'home' },
  { id: 'bills', label: 'Bills & Receipts', icon: 'receipt_long' },
  { id: 'expenses', label: 'Society Expenses', icon: 'account_balance_wallet' },
  { id: 'complaints', label: 'My Complaints', icon: 'build' },
  { id: 'notices', label: 'Notices', icon: 'campaign' },
  { id: 'meetings', label: 'Meetings & Votes', icon: 'event' },
  { id: 'visitors', label: 'Gate & Visitors', icon: 'badge' },
];

export const MemberPortal: React.FC = () => {
  const {
    isDark,
    toggleTheme,
    signOut,
    switchRole,
    members,
    payments,
    expenses,
    authUser,
    activePeriod,
    monthlyAmount,
    openExpenseBill,
    dataError,
    complaints,
    notices,
    meetings,
    visitors,
    raiseComplaint,
    castVote,
    createVisitorPass,
    markNoticesRead,
  } = useSociety();

  const [section, setSection] = useState<MemberSection>('home');
  const [toast, setToast] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentRecord | null>(null);


  // Raise complaint modal
  const [complaintModalOpen, setComplaintModalOpen] = useState(false);
  const [newComplaint, setNewComplaint] = useState({
    title: '',
    category: 'Electrical',
    priority: 'Medium' as const,
    description: '',
  });

  // Visitor pre-approve modal
  const [visitorModalOpen, setVisitorModalOpen] = useState(false);
  const [newVisitor, setNewVisitor] = useState({
    visitorName: '',
    purpose: 'Guest' as const,
    vehicle: '',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

  // The server only sends this member's own record and bills.
  const rajesh =
    members[0] ?? {
      id: 'none', memberCode: '', name: authUser?.name ?? 'Member', unit: '—', lane: '',
      occupancy: 'Owner Occupied' as const, plotAreaSqFt: 0, parkingSlots: '', familyCount: 1,
      vehicleNumber: '', phone: '', email: authUser?.email ?? '', verified: true,
    };
  const memberPayments = payments;
  const currentBill = memberPayments.find((p) => p.periodKey === activePeriod) || memberPayments[0];
  const pastReceipts = memberPayments.filter((p) => p.status === 'Verified');
  const myComplaints = complaints.filter((c) => c.unit === rajesh.unit);
  const unreadNoticesCount = notices.filter((n) => n.unread).length;
  const myVisitors = visitors.filter((v) => v.unit === rajesh.unit);

  const handleComplaintSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComplaint.title.trim()) return;
    raiseComplaint({
      ...newComplaint,
      reportedBy: rajesh.name,
      unit: rajesh.unit,
    });
    setComplaintModalOpen(false);
    setNewComplaint({ title: '', category: 'Electrical', priority: 'Medium', description: '' });
    showToast('Complaint ticket submitted to Society Office.');
  };

  const handleVisitorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVisitor.visitorName.trim()) return;
    const pass = createVisitorPass({
      visitorName: newVisitor.visitorName,
      purpose: newVisitor.purpose,
      unit: rajesh.unit,
      vehicle: newVisitor.vehicle || undefined,
    });
    setVisitorModalOpen(false);
    setNewVisitor({ visitorName: '', purpose: 'Guest', vehicle: '' });
    showToast(`Pre-approved gate pass ${pass.passCode} created for ${pass.visitorName}.`);
  };

  return (
    <div className="min-h-screen flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Resident Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-r border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex-col justify-between gap-gutter-lg min-h-screen sticky top-0 h-screen overflow-y-auto">
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex items-center gap-gutter-sm px-2 py-1">
            <SocietyCrest size="md" />
            <div className="min-w-0">
              <p className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                Shree Kalyan
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                Resident Portal
              </p>
            </div>
          </div>

          <nav aria-label="Member Portal Navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    if (item.id === 'notices') markNoticesRead();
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
                  {item.id === 'notices' && unreadNoticesCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-light-secondary text-light-on-secondary font-body text-label-sm tabular-nums">
                      {unreadNoticesCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <div className="p-3 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-sm shrink-0">
              RP
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-body text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                {rajesh.name}
              </p>
              <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {rajesh.unit} · Owner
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

      {/* Main Resident Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop & Mobile Adaptive Header */}
        <header className="sticky top-0 z-20 min-h-14 lg:min-h-16 py-2 px-gutter-md lg:px-gutter-lg bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-lowest/90 backdrop-blur-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm lg:gap-gutter-md">
            <SocietyCrest size="sm" className="lg:hidden" />
            <div className="lg:hidden">
              <h1 className="font-headline text-title-sm">{rajesh.name}</h1>
              <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Bungalow {rajesh.unit}
              </p>
            </div>
            <h1 className="hidden lg:block font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {section === 'home'
                ? 'Member Self-Service Portal'
                : NAV_ITEMS.find((n) => n.id === section)?.label}
            </h1>
            <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded bg-light-surface-container dark:bg-dark-surface-container font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
              ID: {rajesh.memberCode}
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
              onClick={() => setComplaintModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-gutter-sm px-gutter-md py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                add_comment
              </span>
              <span>Raise Complaint</span>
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
          {section === 'home' && (
            <>
              {/* Top Row: Current Maintenance Bill + Bungalow Details */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-stretch">
                {currentBill && (
                  <article className="lg:col-span-7 h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col justify-between gap-gutter-md">
                    <header className="flex flex-wrap items-start justify-between gap-gutter-sm">
                      <div>
                        <p className="font-body text-label-sm lg:text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          CURRENT MAINTENANCE BILL · {currentBill.period.toUpperCase()}
                        </p>
                        <h2 className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
                          ₹{currentBill.amount.toLocaleString('en-IN')}.00
                        </h2>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center px-3 py-1 rounded-full font-body text-label-sm ${
                          currentBill.status === 'Verified'
                            ? 'bg-light-success-container text-light-on-success-container'
                            : 'bg-light-warning-container text-light-on-warning-container'
                        }`}
                      >
                        {currentBill.status === 'Verified' ? 'Paid' : currentBill.status === 'Overdue' ? 'Overdue' : 'Unpaid · pay by the 10th'}
                      </span>
                    </header>

                    <div className="grid grid-cols-2 gap-gutter-md p-3 rounded bg-light-surface-container-low dark:bg-dark-surface-container">
                      <div>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Monthly Maintenance
                        </p>
                        <p className="font-body text-title-sm tabular-nums">
                          ₹{currentBill.baseAmount.toLocaleString('en-IN')}.00
                        </p>
                      </div>
                      <div>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {currentBill.status === 'Verified' ? 'Received on' : 'Last date to pay'}
                        </p>
                        <p className="font-body text-title-sm">{currentBill.paidAt.replace('Due ', '')}</p>
                      </div>
                    </div>

                    <footer className="flex flex-wrap items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                      {currentBill.status !== 'Verified' ? (
                        <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                          Please give ₹{currentBill.amount.toLocaleString('en-IN')} in cash to the Treasurer. You will get a numbered receipt here.
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(currentBill)}
                          className="inline-flex items-center gap-gutter-sm px-gutter-lg py-2.5 rounded bg-light-success-container text-light-on-success-container font-body text-label-lg"
                        >
                          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                            verified
                          </span>
                          <span>View Receipt {currentBill.receiptId}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedReceipt(currentBill)}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low"
                      >
                        <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                          download
                        </span>
                        <span>{currentBill.status === 'Verified' ? 'Download Receipt' : 'View Bill'}</span>
                      </button>
                    </footer>
                  </article>
                )}

                <article className="lg:col-span-5 h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col justify-between gap-gutter-md">
                  <header className="flex items-center justify-between">
                    <div>
                      <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                        Bungalow {rajesh.unit}
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {rajesh.lane} · {rajesh.occupancy}
                      </p>
                    </div>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-success-container text-light-on-success-container font-body text-label-sm">
                      Verified Member
                    </span>
                  </header>

                  <div className="grid grid-cols-2 gap-gutter-md">
                    <div>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Plot Area
                      </p>
                      <p className="font-body text-title-md tabular-nums">
                        {rajesh.plotAreaSqFt.toLocaleString('en-IN')} sq.ft
                      </p>
                    </div>
                    <div>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Parking Slots
                      </p>
                      <p className="font-body text-title-md tabular-nums">{rajesh.parkingSlots}</p>
                    </div>
                    <div>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Family Members
                      </p>
                      <p className="font-body text-title-md tabular-nums">
                        {rajesh.familyCount} Registered
                      </p>
                    </div>
                    <div>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Vehicles
                      </p>
                      <p className="font-mono text-mono-md">{rajesh.vehicleNumber}</p>
                    </div>
                  </div>
                </article>
              </section>

              {/* Bottom Row: Payment History Table + Society Notices */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
                <div className="lg:col-span-7 flex flex-col gap-gutter-md">
                  <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    Payment History &amp; Receipts
                  </h2>
                  <div className="w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                        <tr>
                          <th scope="col" className="px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Period
                          </th>
                          <th scope="col" className="px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Receipt ID
                          </th>
                          <th scope="col" className="px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                            Amount
                          </th>
                          <th scope="col" className="px-gutter-md py-3 font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Receipt
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                        {pastReceipts.map((r) => (
                          <tr key={r.id}>
                            <td className="px-gutter-md py-3 font-body text-body-md">{r.period}</td>
                            <td className="px-gutter-md py-3 font-mono text-mono-md tabular-nums">
                              {r.receiptId}
                            </td>
                            <td className="px-gutter-md py-3 font-body text-body-md text-right tabular-nums">
                              ₹{r.amount.toLocaleString('en-IN')}.00
                            </td>
                            <td className="px-gutter-md py-3">
                              <button
                                type="button"
                                onClick={() => setSelectedReceipt(r)}
                                className="inline-flex items-center gap-1 font-body text-label-md text-light-primary dark:text-dark-primary hover:underline"
                              >
                                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                                  download
                                </span>
                                PDF
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                  <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    Society Notices &amp; Meetings
                  </h2>
                  {notices.slice(0, 2).map((n) => (
                    <article
                      key={n.id}
                      onClick={() => {
                        if (n.tag === 'AGM & Voting') setSection('meetings');
                      }}
                      className={`bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm ${
                        n.tag === 'AGM & Voting' ? 'cursor-pointer hover:border-light-primary' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`px-2 py-0.5 rounded-full font-body text-label-sm ${
                            n.tag === 'Important Notice'
                              ? 'bg-light-secondary-container text-light-on-secondary-container'
                              : 'bg-light-tertiary-container text-light-on-tertiary-container'
                          }`}
                        >
                          {n.tag}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {n.date}
                        </span>
                      </div>
                      <h3 className="font-body text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {n.title}
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {n.body}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            </>
          )}

          {section === 'expenses' && (
            <section className="flex flex-col gap-gutter-md">
              <div>
                <h2 className="font-headline text-title-lg">Society Expenses</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Every rupee the society spends, with the reason and the bill. Total: ₹
                  {expenses.filter((e) => !e.reversed).reduce((t, e) => t + e.amount, 0).toLocaleString('en-IN')}
                </p>
              </div>
              {expenses.length === 0 ? (
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No expenses have been added yet.
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {expenses.map((ex) => (
                    <article
                      key={ex.id}
                      className={`bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-wrap items-start justify-between gap-gutter-sm ${
                        ex.reversed ? 'opacity-50 line-through' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {ex.date} · {ex.category} · {ex.voucherNo}
                        </p>
                        <p className="font-body text-title-sm">{ex.vendor}</p>
                        <p className="font-body text-body-md">{ex.description}</p>
                      </div>
                      <div className="text-right flex flex-col items-end gap-1">
                        <p className="font-headline text-title-md tabular-nums">₹{ex.amount.toLocaleString('en-IN')}</p>
                        {ex.hasBill && (
                          <button
                            type="button"
                            onClick={() => openExpenseBill(ex.id).catch((e) => showToast(e instanceof Error ? e.message : 'Could not open the bill'))}
                            className="text-label-md text-light-primary dark:text-dark-primary hover:underline"
                          >
                            View bill
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {section === 'bills' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-title-lg">All Bills &amp; Official Receipts</h2>
              </div>
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                    <tr>
                      <th className="px-gutter-md py-3 text-label-md">Period</th>
                      <th className="px-gutter-md py-3 text-label-md">Reference</th>
                      <th className="px-gutter-md py-3 text-label-md">Paid by</th>
                      <th className="px-gutter-md py-3 text-label-md text-right">Amount</th>
                      <th className="px-gutter-md py-3 text-label-md">Status</th>
                      <th className="px-gutter-md py-3 text-label-md">Download</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {memberPayments.map((p) => (
                      <tr key={p.id}>
                        <td className="px-gutter-md py-3">{p.period}</td>
                        <td className="px-gutter-md py-3 font-mono text-mono-md">{p.receiptId}</td>
                        <td className="px-gutter-md py-3 text-body-sm">{p.mode}</td>
                        <td className="px-gutter-md py-3 text-right tabular-nums">
                          ₹{p.amount.toLocaleString('en-IN')}.00
                        </td>
                        <td className="px-gutter-md py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-label-sm ${
                              p.status === 'Verified'
                                ? 'bg-light-success-container text-light-on-success-container'
                                : 'bg-light-warning-container text-light-on-warning-container'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="px-gutter-md py-3">
                          <button
                            type="button"
                            onClick={() => setSelectedReceipt(p)}
                            className="text-label-md text-light-primary dark:text-dark-primary hover:underline"
                          >
                            {p.status === 'Verified' ? 'View Receipt' : 'View Bill'}
                          </button>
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
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-title-lg">My Bungalow Complaints ({myComplaints.length})</h2>
                <button
                  type="button"
                  onClick={() => setComplaintModalOpen(true)}
                  className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-md"
                >
                  New Complaint
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {myComplaints.map((c) => (
                  <article
                    key={c.id}
                    className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {c.ticketNo} · {c.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-label-sm ${
                          c.status === 'Resolved'
                            ? 'bg-light-success-container text-light-on-success-container'
                            : c.status === 'In Progress'
                            ? 'bg-light-warning-container text-light-on-warning-container'
                            : 'bg-light-error-container text-light-on-error-container'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    <h3 className="font-headline text-title-md">{c.title}</h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {c.description}
                    </p>
                    <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Assigned: {c.assignedTo} · {c.createdAt}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {section === 'notices' && (
            <section className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg">Official Society Circulars &amp; Notices</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {notices.map((n) => (
                  <article
                    key={n.id}
                    className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container text-label-sm">
                        {n.tag}
                      </span>
                      <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {n.date}
                      </span>
                    </div>
                    <h3 className="font-headline text-title-md">{n.title}</h3>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {n.body}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {section === 'meetings' && (
            <section className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg">Society Meetings &amp; One-Member-One-Vote Ballots</h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
                {meetings.map((m) => (
                  <article
                    key={m.id}
                    className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                  >
                    <div>
                      <h3 className="font-headline text-title-md">{m.title}</h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {m.dateTime} · {m.venue}
                      </p>
                    </div>
                    <div>
                      <p className="text-label-md mb-1">Agenda</p>
                      <ul className="list-disc list-inside text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant space-y-1">
                        {m.agenda.map((a, idx) => (
                          <li key={idx}>{a}</li>
                        ))}
                      </ul>
                    </div>
                    {m.hasVote && (
                      <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                        <p className="font-body text-title-sm">{m.voteQuestion}</p>
                        <p className="font-body text-body-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Current Tally — For: {m.votesFor} · Against: {m.votesAgainst} · Abstain: {m.votesAbstain}
                        </p>
                        {m.memberVote ? (
                          <div className="p-2.5 rounded bg-light-success-container text-light-on-success-container text-label-md">
                            Your immutable ballot recorded: {m.memberVote}
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {(['For', 'Against', 'Abstain'] as const).map((choice) => (
                              <button
                                key={choice}
                                type="button"
                                onClick={() => {
                                  castVote(m.id, choice);
                                  showToast(`Ballot "${choice}" recorded for ${rajesh.unit}.`);
                                }}
                                className="px-3 py-1.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-md"
                              >
                                Vote {choice}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {section === 'visitors' && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-title-lg">Gate &amp; Visitor Passes ({rajesh.unit})</h2>
                <button
                  type="button"
                  onClick={() => setVisitorModalOpen(true)}
                  className="px-gutter-md py-2 rounded bg-light-primary text-light-on-primary text-label-md"
                >
                  Pre-Approve Visitor
                </button>
              </div>
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {myVisitors.map((v) => (
                  <div key={v.id} className="p-gutter-md flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-body text-title-sm">{v.visitorName}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {v.purpose} · {v.time} {v.vehicle ? `· ${v.vehicle}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-gutter-sm">
                      <span className="font-mono text-mono-md px-2.5 py-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container">
                        Gate Code: {v.passCode}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container text-label-sm">
                        {v.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Mobile Resident Bottom Navigation Dock */}
      <nav
        aria-label="Mobile Resident Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-20 h-16 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-t border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-4"
      >
        {(
          [
            { id: 'home', label: 'Home', icon: 'home' },
            { id: 'bills', label: 'Bills', icon: 'receipt_long' },
            { id: 'complaints', label: 'Help', icon: 'build' },
            { id: 'notices', label: 'Notices', icon: 'campaign' },
          ] as const
        ).map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                if (item.id === 'notices') markNoticesRead();
              }}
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
        open={complaintModalOpen}
        onClose={() => setComplaintModalOpen(false)}
        title="Raise Maintenance Complaint"
        subtitle={`Submitting for Bungalow ${rajesh.unit}`}
      >
        <form onSubmit={handleComplaintSubmit} className="flex flex-col gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Issue Summary</span>
            <input
              type="text"
              required
              placeholder="e.g. Water pipeline valve leak near porch"
              value={newComplaint.title}
              onChange={(e) => setNewComplaint({ ...newComplaint, title: e.target.value })}
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Category</span>
              <select
                value={newComplaint.category}
                onChange={(e) => setNewComplaint({ ...newComplaint, category: e.target.value })}
                className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              >
                <option>Electrical</option>
                <option>Plumbing &amp; Water</option>
                <option>Security &amp; Gate</option>
                <option>Gardening</option>
                <option>Civil Works</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Priority</span>
              <select
                value={newComplaint.priority}
                onChange={(e) =>
                  setNewComplaint({
                    ...newComplaint,
                    priority: e.target.value as typeof newComplaint.priority,
                  })
                }
                className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Details</span>
            <textarea
              rows={3}
              required
              value={newComplaint.description}
              onChange={(e) => setNewComplaint({ ...newComplaint, description: e.target.value })}
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <div className="flex justify-end gap-gutter-sm mt-2">
            <button
              type="button"
              onClick={() => setComplaintModalOpen(false)}
              className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
            >
              Submit Ticket
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={visitorModalOpen}
        onClose={() => setVisitorModalOpen(false)}
        title="Pre-Approve Guest / Delivery Pass"
      >
        <form onSubmit={handleVisitorSubmit} className="flex flex-col gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="text-label-md">Visitor / Service Name</span>
            <input
              type="text"
              required
              value={newVisitor.visitorName}
              onChange={(e) => setNewVisitor({ ...newVisitor, visitorName: e.target.value })}
              className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Purpose</span>
              <select
                value={newVisitor.purpose}
                onChange={(e) =>
                  setNewVisitor({
                    ...newVisitor,
                    purpose: e.target.value as typeof newVisitor.purpose,
                  })
                }
                className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              >
                <option>Guest</option>
                <option>Delivery</option>
                <option>Maintenance</option>
                <option>Cab</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-label-md">Vehicle (Optional)</span>
              <input
                type="text"
                placeholder="GJ-01-XX-1234"
                value={newVisitor.vehicle}
                onChange={(e) => setNewVisitor({ ...newVisitor, vehicle: e.target.value })}
                className="px-3 py-2 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              />
            </label>
          </div>
          <div className="flex justify-end gap-gutter-sm mt-2">
            <button
              type="button"
              onClick={() => setVisitorModalOpen(false)}
              className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary text-label-md"
            >
              Generate 6-Digit Pass
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
