import React from 'react';
import { PaymentRecord } from '../types';
import { useSociety } from '../context/SocietyContext';
import { Modal } from './Modal';
import { SocietyCrest } from './SocietyCrest';

interface ReceiptModalProps {
  payment: PaymentRecord | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ payment, onClose }) => {
  const { selectedSociety, authUser } = useSociety();
  if (!payment) return null;

  const isPaid = payment.status === 'Verified';
  const regNo = authUser?.society?.regNo ?? '';

  const handleDownloadTextReceipt = () => {
    const content = [
      selectedSociety.toUpperCase(),
      regNo ? `REG. NO: ${regNo}` : '',
      '====================================================',
      `Document Type : ${isPaid ? 'OFFICIAL MAINTENANCE RECEIPT' : 'MAINTENANCE BILL STATEMENT'}`,
      `Reference ID  : ${payment.receiptId}`,
      `Billing Period: ${payment.period}`,
      `Member Name   : ${payment.memberName}`,
      `Bungalow Unit : ${payment.unit}`,
      `Payment Mode  : ${payment.mode}`,
      `Status        : ${payment.status}`,
      `Timestamp     : ${payment.paidAt}`,
      '----------------------------------------------------',
      `Monthly Maintenance : Rs. ${payment.baseAmount.toLocaleString('en-IN')}.00`,
      `TOTAL AMOUNT     : Rs. ${payment.amount.toLocaleString('en-IN')}.00`,
      '====================================================',
      payment.receivedBy ? `Cash received by: ${payment.receivedBy} (Treasurer)` : 'Payment not received yet',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${payment.receiptId}_${payment.unit}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      open={Boolean(payment)}
      onClose={onClose}
      title={isPaid ? 'Official Digital Receipt' : 'Maintenance Bill Statement'}
      subtitle={`Reference ${payment.receiptId} · ${payment.period}`}
    >
      <div className="flex flex-col gap-gutter-md">
        <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <SocietyCrest size="sm" />
            <div>
              <p className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface">
                {selectedSociety}
              </p>
              <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {regNo ? `REG. NO: ${regNo}` : ''}
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full font-body text-label-sm ${
              isPaid
                ? 'bg-light-success-container text-light-on-success-container'
                : 'bg-light-warning-container text-light-on-warning-container'
            }`}
          >
            {payment.status}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-gutter-sm text-body-sm">
          <div>
            <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Member</p>
            <p className="font-semibold text-light-on-surface dark:text-dark-on-surface">
              {payment.memberName}
            </p>
          </div>
          <div>
            <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Bungalow</p>
            <p className="font-mono font-semibold text-light-on-surface dark:text-dark-on-surface">
              {payment.unit}
            </p>
          </div>
          <div>
            <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Payment Mode</p>
            <p className="font-medium text-light-on-surface dark:text-dark-on-surface">{payment.mode}</p>
          </div>
          <div>
            <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{isPaid ? 'Received on' : 'Last date to pay'}</p>
            <p className="font-medium text-light-on-surface dark:text-dark-on-surface">{payment.paidAt}</p>
          </div>
        </div>

        <div className="border-t border-b border-light-outline-variant dark:border-dark-outline-variant py-gutter-sm flex flex-col gap-1.5 text-body-md">
          <div className="flex justify-between">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Monthly Maintenance
            </span>
            <span className="tabular-nums font-medium">
              ₹{payment.baseAmount.toLocaleString('en-IN')}.00
            </span>
          </div>
          <div className="flex justify-between pt-2 mt-1 border-t border-light-outline-variant dark:border-dark-outline-variant font-headline text-title-md">
            <span>Total</span>
            <span className="tabular-nums">₹{payment.amount.toLocaleString('en-IN')}.00</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              print
            </span>
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadTextReceipt}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md hover:bg-light-primary-container transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              download
            </span>
            <span>{isPaid ? 'Download Receipt' : 'Download Bill'}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
