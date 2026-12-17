import React from 'react';
import { PaymentRecord } from '../types';
import { useSociety } from '../context/SocietyContext';
import societyStamp from '../assets/society-stamp.png';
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

  const handleDownloadReceiptPdf = async () => {
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 18;
      const contentWidth = pageWidth - margin * 2;
      const columnGap = 12;
      const columnWidth = (contentWidth - columnGap) / 2;
      const formatAmount = (amount: number) =>
        `INR ${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

      pdf.setDrawColor(45, 55, 72);
      pdf.setLineWidth(0.5);
      pdf.roundedRect(12, 12, pageWidth - 24, pageHeight - 24, 2, 2);

      pdf.setTextColor(27, 45, 55);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(18);
      const societyName = pdf.splitTextToSize(selectedSociety.toUpperCase(), contentWidth);
      pdf.text(societyName, margin, 29);
      let y = 29 + societyName.length * 7;

      if (regNo) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9);
        pdf.text(`REG. NO: ${regNo}`, margin, y);
        y += 6;
      }

      pdf.setDrawColor(190, 199, 205);
      pdf.line(margin, y, pageWidth - margin, y);
      y += 13;

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(15);
      pdf.text(isPaid ? 'OFFICIAL DIGITAL PAYMENT RECEIPT' : 'MAINTENANCE BILL STATEMENT', margin, y);
      y += 7;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(90, 103, 112);
      pdf.text(isPaid ? 'Payment received and recorded' : 'Payment is not yet received', margin, y);
      y += 12;

      const drawField = (label: string, value: string, x: number, top: number, width: number) => {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(90, 103, 112);
        pdf.text(label.toUpperCase(), x, top);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.setTextColor(27, 45, 55);
        const lines = pdf.splitTextToSize(value || '-', width);
        pdf.text(lines, x, top + 6);
        return lines.length;
      };

      const drawFieldRow = (
        left: { label: string; value: string },
        right: { label: string; value: string },
      ) => {
        const leftLines = drawField(left.label, left.value, margin, y, columnWidth);
        const rightLines = drawField(right.label, right.value, margin + columnWidth + columnGap, y, columnWidth);
        y += 15 + Math.max(leftLines, rightLines, 1) * 4;
      };

      drawFieldRow(
        { label: 'Member', value: payment.memberName },
        { label: 'Bungalow unit', value: payment.unit },
      );
      drawFieldRow(
        { label: 'Billing period', value: payment.period },
        { label: 'Payment mode', value: payment.mode },
      );
      drawFieldRow(
        { label: 'Receipt / bill reference', value: payment.receiptId },
        { label: isPaid ? 'Received on' : 'Due date', value: payment.paidAt },
      );

      y += 2;
      pdf.setDrawColor(190, 199, 205);
      pdf.line(margin, y, pageWidth - margin, y);
      y += 9;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(27, 45, 55);
      pdf.text('AMOUNT DETAILS', margin, y);
      y += 8;

      const drawAmountRow = (label: string, amount: number, bold = false) => {
        pdf.setFont('helvetica', bold ? 'bold' : 'normal');
        pdf.setFontSize(bold ? 12 : 10);
        pdf.setTextColor(27, 45, 55);
        pdf.text(label, margin, y);
        pdf.text(formatAmount(amount), pageWidth - margin, y, { align: 'right' });
        y += bold ? 9 : 7;
      };

      drawAmountRow('Monthly maintenance', payment.baseAmount);
      if (payment.sinkingFund > 0) drawAmountRow('Sinking fund', payment.sinkingFund);
      if (payment.lateFee > 0) drawAmountRow('Late fee', payment.lateFee);
      pdf.setDrawColor(190, 199, 205);
      pdf.line(margin, y - 2, pageWidth - margin, y - 2);
      drawAmountRow('TOTAL', payment.amount, true);

      if (payment.receivedBy) {
        y += 3;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9);
        pdf.setTextColor(90, 103, 112);
        pdf.text(`Received by: ${payment.receivedBy} (Treasurer)`, margin, y);
      }

      if (isPaid) {
        const stamp = new Image();
        stamp.src = societyStamp;
        await stamp.decode();
        const stampWidth = 38;
        const stampHeight = stampWidth / (stamp.naturalWidth / stamp.naturalHeight);
        const stampX = pageWidth - margin - stampWidth;
        const stampY = Math.max(y + 8, pageHeight - 78);
        pdf.addImage(stamp, 'PNG', stampX, stampY, stampWidth, stampHeight);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(90, 103, 112);
        pdf.text('Society stamp', stampX + stampWidth / 2, stampY + stampHeight + 4, { align: 'center' });
      }

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(90, 103, 112);
      pdf.text('System-generated document.', margin, pageHeight - 20);
      const fileName = `${payment.receiptId}_${payment.unit}`.replace(/[^a-zA-Z0-9._-]+/g, '_');
      pdf.save(`${fileName}.pdf`);
    } catch (error) {
      console.error('Failed to generate receipt PDF', error);
      window.alert('Could not generate the PDF. Please try again.');
    }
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
            onClick={handleDownloadReceiptPdf}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md hover:bg-light-primary-container transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              download
            </span>
            <span>{isPaid ? 'Download Receipt PDF' : 'Download Bill PDF'}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
