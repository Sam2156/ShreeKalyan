import ExcelJS from 'exceljs';
import { Bill } from '../models/Bill.js';
import { Expense } from '../models/Expense.js';
import { Member } from '../models/Member.js';
import { Payment } from '../models/Payment.js';
import { currentPeriod, periodIndex, periodLabel } from './dates.js';

const IST_MS = 5.5 * 60 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');

// dd-mm-yyyy in Indian time, written as text exactly like the society's own sheet.
export const dmy = (date) => {
  const d = new Date(new Date(date).getTime() + IST_MS);
  return `${pad(d.getUTCDate())}-${pad(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;
};
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m = 1..12

const natural = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });

const thin = { style: 'thin', color: { argb: 'FF9AA0A6' } };
const border = { top: thin, left: thin, bottom: thin, right: thin };

function title(ws, text, cols) {
  ws.mergeCells(1, 1, 1, cols);
  const c = ws.getCell(1, 1);
  c.value = text;
  c.font = { bold: true, size: 14 };
  c.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 26;
}

function headerRow(ws, rowNo, labels) {
  const row = ws.getRow(rowNo);
  labels.forEach((l, i) => {
    const c = row.getCell(i + 1);
    c.value = l;
    c.font = { bold: true };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF7' } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.border = border;
  });
  row.height = 22;
}

function boxRow(row, cols) {
  for (let i = 1; i <= cols; i++) row.getCell(i).border = border;
}

// ---- Sheet 1: Maintenance Collection (one row per bungalow, per month: amount + date of cash given) ----
export async function addMaintenanceSheet(wb, society, year) {
  const members = (await Member.find({ societyId: society._id, status: 'active' })).sort((a, b) => natural(a.unit, b.unit));
  const bills = await Bill.find({ societyId: society._id, period: { $gte: `${year}-01`, $lte: `${year}-12` } });
  const byKey = new Map(bills.map((b) => [`${b.memberId}|${b.period}`, b]));

  const cols = 2 + 12 * 2;
  const ws = wb.addWorksheet('Maintenance Collection', { views: [{ state: 'frozen', xSplit: 2, ySplit: 3 }] });
  title(ws, `Maintenance Collection (${year})`, cols);
  headerRow(ws, 3, ['House No', 'Name', ...MONTHS.flatMap((m) => [m, 'Date of cash given'])]);

  const totalPaid = Array(12).fill(0);
  const totalPending = Array(12).fill(0);
  let r = 4;
  for (const m of members) {
    const row = ws.getRow(r++);
    row.getCell(1).value = /^\d+$/.test(m.unit) ? Number(m.unit) : m.unit;
    row.getCell(2).value = m.name;
    for (let i = 0; i < 12; i++) {
      const period = `${year}-${pad(i + 1)}`;
      const bill = byKey.get(`${m._id}|${period}`);
      const amountCell = row.getCell(3 + i * 2);
      const dateCell = row.getCell(4 + i * 2);
      if (!bill) {
        amountCell.value = '-';
        dateCell.value = '-';
      } else if (bill.status === 'paid') {
        amountCell.value = bill.amount;
        amountCell.numFmt = '#,##0';
        dateCell.value = dmy(bill.paidAt);
        totalPaid[i] += bill.amount;
      } else {
        amountCell.value = 'Pending';
        amountCell.font = { color: { argb: 'FFC62828' } };
        dateCell.value = '-';
        totalPending[i] += bill.amount;
      }
      amountCell.alignment = { horizontal: 'center' };
      dateCell.alignment = { horizontal: 'center' };
    }
    boxRow(row, cols);
  }

  for (const [label, totals] of [['Total collected', totalPaid], ['Total pending', totalPending]]) {
    const row = ws.getRow(r++);
    row.getCell(2).value = label;
    row.getCell(2).font = { bold: true };
    totals.forEach((t, i) => {
      const c = row.getCell(3 + i * 2);
      c.value = t;
      c.numFmt = '#,##0';
      c.font = { bold: true };
      c.alignment = { horizontal: 'center' };
    });
    boxRow(row, cols);
  }

  ws.getColumn(1).width = 10;
  ws.getColumn(2).width = 28;
  for (let i = 0; i < 12; i++) {
    ws.getColumn(3 + i * 2).width = 10;
    ws.getColumn(4 + i * 2).width = 18;
  }
}

// ---- Sheet 2: Monthly Expense (Voucher, Vendor & Narration, Amount, Date) ----
export async function addExpenseSheet(wb, society, month) {
  const [y, m] = month.split('-').map(Number);
  const from = new Date(Date.UTC(y, m - 1, 1) - IST_MS);
  const to = new Date(Date.UTC(y, m, 1) - IST_MS);
  const expenses = await Expense.find({ societyId: society._id, status: 'posted', date: { $gte: from, $lt: to } }).sort({ date: 1, voucherNo: 1 });

  const ws = wb.addWorksheet('Monthly Expense', { views: [{ state: 'frozen', ySplit: 3 }] });
  title(ws, `Monthly Expense (${periodLabel(month)})`, 4);
  headerRow(ws, 3, ['Voucher', 'Vendor & Narration', 'Amount (₹)', 'Date']);

  let r = 4;
  let total = 0;
  for (const e of expenses) {
    const row = ws.getRow(r++);
    row.getCell(1).value = e.voucherNo;
    row.getCell(2).value = `${e.vendor} – ${e.description}`;
    row.getCell(2).alignment = { wrapText: true, vertical: 'top' };
    row.getCell(3).value = e.amount;
    row.getCell(3).numFmt = '#,##0.00';
    row.getCell(4).value = dmy(e.date);
    row.getCell(4).alignment = { horizontal: 'center' };
    boxRow(row, 4);
    total += e.amount;
  }
  if (!expenses.length) {
    const row = ws.getRow(r++);
    row.getCell(2).value = 'No expenses in this month';
    row.getCell(2).font = { italic: true };
    boxRow(row, 4);
  }
  const t = ws.getRow(r);
  t.getCell(2).value = 'Total';
  t.getCell(2).font = { bold: true };
  t.getCell(2).alignment = { horizontal: 'right' };
  t.getCell(3).value = total;
  t.getCell(3).numFmt = '#,##0.00';
  t.getCell(3).font = { bold: true };
  boxRow(t, 4);

  ws.getColumn(1).width = 16;
  ws.getColumn(2).width = 60;
  ws.getColumn(3).width = 16;
  ws.getColumn(4).width = 14;
}

// ---- Sheet: Monthly Payments (receipt ledger for the selected billing period) ----
export async function addPaymentSheet(wb, society, month) {
  const bills = (await Bill.find({ societyId: society._id, period: month })).sort((a, b) => natural(a.unit, b.unit));
  const ws = wb.addWorksheet('Monthly Payments', { views: [{ state: 'frozen', ySplit: 3 }] });
  title(ws, `Payments Ledger (${periodLabel(month)})`, 7);
  headerRow(ws, 3, ['Reference', 'Member', 'Unit', 'Mode', 'Amount (₹)', 'Status', 'Payment / Due Date']);

  let r = 4;
  let collected = 0;
  let pending = 0;
  const now = new Date();
  for (const bill of bills) {
    const paid = bill.status === 'paid';
    const overdue = !paid && bill.dueDate < now;
    const row = ws.getRow(r++);
    row.getCell(1).value = bill.receiptNo || bill.billNo;
    row.getCell(2).value = bill.memberName;
    row.getCell(3).value = /^\d+$/.test(bill.unit) ? Number(bill.unit) : bill.unit;
    row.getCell(4).value = paid ? 'Cash' : 'Pending';
    row.getCell(5).value = bill.amount;
    row.getCell(5).numFmt = '#,##0.00';
    row.getCell(6).value = paid ? 'Verified' : overdue ? 'Overdue' : 'Unpaid';
    row.getCell(7).value = dmy(paid ? bill.paidAt : bill.dueDate);
    row.getCell(7).alignment = { horizontal: 'center' };
    boxRow(row, 7);
    if (paid) collected += bill.amount;
    else pending += bill.amount;
  }
  if (!bills.length) {
    const row = ws.getRow(r++);
    row.getCell(2).value = 'No payments or bills in this month';
    row.getCell(2).font = { italic: true };
    boxRow(row, 7);
  }
  for (const [label, amount] of [['Total collected', collected], ['Total pending', pending]]) {
    const row = ws.getRow(r++);
    row.getCell(4).value = label;
    row.getCell(4).font = { bold: true };
    row.getCell(4).alignment = { horizontal: 'right' };
    row.getCell(5).value = amount;
    row.getCell(5).numFmt = '#,##0.00';
    row.getCell(5).font = { bold: true };
    boxRow(row, 7);
  }

  ws.getColumn(1).width = 20;
  ws.getColumn(2).width = 28;
  ws.getColumn(3).width = 10;
  ws.getColumn(4).width = 14;
  ws.getColumn(5).width = 16;
  ws.getColumn(6).width = 14;
  ws.getColumn(7).width = 22;
}

// ---- Sheet 3: Account Balance (month, open, close/total) ----
export async function addBalanceSheet(wb, society, year) {
  const payments = await Payment.find({ societyId: society._id, status: 'received' }).select('amount paidAt');
  const expenses = await Expense.find({ societyId: society._id, status: 'posted' }).select('amount date');
  const collected = new Map();
  const spent = new Map();
  for (const p of payments) collected.set(currentPeriod(p.paidAt), (collected.get(currentPeriod(p.paidAt)) ?? 0) + p.amount);
  for (const e of expenses) spent.set(currentPeriod(e.date), (spent.get(currentPeriod(e.date)) ?? 0) + e.amount);

  const jan = `${year}-01`;
  const startPeriod = society.openingBalanceMonth ?? jan;
  const endPeriod = periodIndex(`${year}-12`) < periodIndex(currentPeriod()) ? `${year}-12` : currentPeriod();

  const ws = wb.addWorksheet('Account Balance', { views: [{ state: 'frozen', ySplit: 3 }] });
  // First four columns are exactly the society's sheet. The three extra columns on the right explain the numbers.
  title(ws, `Account Balance (${year})`, 7);
  headerRow(ws, 3, ['Month name', 'Open Balance', 'Close Balance', 'Total Balance', 'Opening amount (₹)', 'Cash collected (₹)', 'Expenses (₹)']);

  let running = society.openingBalance ?? 0;
  let r = 4;
  for (let idx = periodIndex(startPeriod); idx <= periodIndex(endPeriod); idx++) {
    const y = Math.floor(idx / 12);
    const mo = (idx % 12) + 1;
    const key = `${y}-${pad(mo)}`;
    const open = running;
    const inAmt = collected.get(key) ?? 0;
    const outAmt = spent.get(key) ?? 0;
    running = open + inAmt - outAmt;
    if (y !== year) continue; // earlier years only feed the running balance
    const row = ws.getRow(r++);
    row.getCell(1).value = MONTHS[mo - 1];
    row.getCell(2).value = `01-${pad(mo)}-${y}`;
    row.getCell(3).value = `${pad(lastDay(y, mo))}-${pad(mo)}-${y}`;
    row.getCell(4).value = running;
    row.getCell(5).value = open;
    row.getCell(6).value = inAmt;
    row.getCell(7).value = outAmt;
    for (let c = 4; c <= 7; c++) row.getCell(c).numFmt = '#,##0.00';
    row.getCell(4).font = { bold: true };
    row.getCell(2).alignment = { horizontal: 'center' };
    row.getCell(3).alignment = { horizontal: 'center' };
    boxRow(row, 7);
  }
  if (r === 4) {
    ws.getRow(r).getCell(1).value = 'No months to show for this year yet';
    ws.getRow(r).getCell(1).font = { italic: true };
  }
  ws.getColumn(1).width = 14;
  ws.getColumn(2).width = 16;
  ws.getColumn(3).width = 16;
  for (let c = 4; c <= 7; c++) ws.getColumn(c).width = 20;
}

export async function buildWorkbook(society, { sheet, year, month }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = society.name;
  wb.created = new Date();
  if (sheet === 'all' || sheet === 'maintenance') await addMaintenanceSheet(wb, society, year);
  if (sheet === 'payments') await addPaymentSheet(wb, society, month);
  if (sheet === 'all' || sheet === 'expenses') await addExpenseSheet(wb, society, month);
  if (sheet === 'all' || sheet === 'balance') await addBalanceSheet(wb, society, year);
  return wb.xlsx.writeBuffer();
}
