import ExcelJS from 'exceljs';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Member } from '../src/models/Member.js';
import { Society } from '../src/models/Society.js';
import { User } from '../src/models/User.js';
import { currentPeriod } from '../src/services/dates.js';
import { hashPassword } from '../src/utils/password.js';

const run = process.env.MONGODB_TEST_URI ? describe : describe.skip;
const PASS = 'Kalyan@2026';

const binary = (res, cb) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

run('Excel export, admin-created Treasurer, invite links', () => {
  const app = createApp();
  let socA, socB, auth = {};
  const period = currentPeriod();
  const year = Number(period.slice(0, 4));
  const monthIdx = Number(period.slice(5)) - 1;

  const login = async (email, password = PASS) => {
    const r = await request(app).post('/api/auth/login').send({ email, password });
    expect(r.status).toBe(200);
    return { Authorization: `Bearer ${r.body.accessToken}` };
  };
  const load = async (res) => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.body);
    return wb;
  };
  const exportXlsx = (headers, qs) => request(app).get(`/api/reports/export?${qs}`).set(headers).buffer(true).parse(binary);

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_TEST_URI);
    await mongoose.connection.dropDatabase();
    const passwordHash = await hashPassword(PASS);
    socA = await Society.create({ name: 'Shree Kalyan Test', regNo: 'R-A', status: 'active' });
    socB = await Society.create({ name: 'Other Society', regNo: 'R-B', status: 'active' });
    await User.create({ name: 'Treasurer', email: 't@x.org', role: 'treasurer', societyId: socA._id, passwordHash });
    await User.create({ name: 'Admin', email: 'a@x.org', role: 'society_admin', societyId: socA._id, passwordHash });
    await User.create({ name: 'Mem', email: 'm@x.org', role: 'member', societyId: socA._id, passwordHash });
    await Member.insertMany(Array.from({ length: 32 }, (_, i) => ({
      societyId: socA._id, memberCode: `K${i + 1}`, unit: String(i + 1), name: `Member ${i + 1}`,
    })));
    await Member.create({ societyId: socB._id, memberCode: 'K1', unit: '99', name: 'Outsider' });
    auth.t = await login('t@x.org');
    auth.a = await login('a@x.org');
    auth.m = await login('m@x.org');

    await request(app).post('/api/bills/generate').set(auth.t).send({ period });
    const bills = (await request(app).get(`/api/bills?period=${period}`).set(auth.t)).body.bills;
    const unit1 = bills.find((b) => b.unit === '1');
    await request(app).post(`/api/bills/${unit1._id}/pay`).set(auth.t).send({});
    await request(app).post('/api/expenses').set(auth.t).send({
      date: new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10),
      category: 'Security', vendor: 'ABC Security', description: 'Guard salary', amount: 400,
    });
    await request(app).patch('/api/society/opening-balance').set(auth.t).send({ amount: 500, month: period });
  });
  afterAll(async () => { await mongoose.disconnect(); });

  it('maintenance sheet lists bungalows 1..32 in order, with amount and date of cash given', async () => {
    const res = await exportXlsx(auth.t, `sheet=maintenance&year=${year}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('spreadsheetml');
    const ws = (await load(res)).getWorksheet('Maintenance Collection');
    expect(ws.getCell('A3').value).toBe('House No');
    expect(ws.getCell('C3').value).toBe('Jan');
    expect(ws.getCell('D3').value).toBe('Date of cash given');
    const units = Array.from({ length: 32 }, (_, i) => ws.getCell(4 + i, 1).value);
    expect(units).toEqual(Array.from({ length: 32 }, (_, i) => i + 1));
    expect(ws.getCell(4, 2).value).toBe('Member 1');
    const amountCol = 3 + monthIdx * 2;
    expect(ws.getCell(4, amountCol).value).toBe(1500); // unit 1 paid
    expect(String(ws.getCell(4, amountCol + 1).value)).toMatch(/^\d{2}-\d{2}-\d{4}$/);
    expect(ws.getCell(5, amountCol).value).toBe('Pending'); // unit 2 unpaid
    expect(ws.getCell(5, amountCol + 1).value).toBe('-');
    const otherMonth = monthIdx === 0 ? 3 + 2 : 3; // a month with no bills
    expect(ws.getCell(4, otherMonth).value).toBe('-');
    expect(ws.getCell(36, 2).value).toBe('Total collected');
    expect(ws.getCell(36, amountCol).value).toBe(1500);
    expect(ws.getCell(37, amountCol).value).toBe(31 * 1500);
  });

  it("does not include another society's bungalows", async () => {
    const res = await exportXlsx(auth.t, `sheet=maintenance&year=${year}`);
    const ws = (await load(res)).getWorksheet('Maintenance Collection');
    const names = [];
    ws.eachRow((row) => names.push(String(row.getCell(2).value)));
    expect(names).not.toContain('Outsider');
  });

  it('expense sheet has Voucher, Vendor & Narration, Amount, Date and a total', async () => {
    const res = await exportXlsx(auth.t, `sheet=expenses&month=${period}`);
    const ws = (await load(res)).getWorksheet('Monthly Expense');
    expect([1, 2, 3, 4].map((c) => ws.getCell(3, c).value)).toEqual(['Voucher', 'Vendor & Narration', 'Amount (₹)', 'Date']);
    expect(String(ws.getCell('A4').value)).toMatch(/^VCH-\d{4}-0001$/);
    expect(ws.getCell('B4').value).toContain('ABC Security');
    expect(ws.getCell('C4').value).toBe(400);
    expect(ws.getCell('C5').value).toBe(400);
  });

  it('payments sheet exports the selected month ledger with collected and pending totals', async () => {
    const res = await exportXlsx(auth.t, `sheet=payments&month=${period}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toContain(`payment-ledger-${period}.xlsx`);
    const ws = (await load(res)).getWorksheet('Monthly Payments');
    expect([1, 2, 3, 4, 5, 6, 7].map((c) => ws.getCell(3, c).value)).toEqual([
      'Reference', 'Member', 'Unit', 'Mode', 'Amount (₹)', 'Status', 'Payment / Due Date',
    ]);
    expect(ws.getCell('A4').value).toMatch(/^RCP-\d{4}-\d{4}$/);
    expect(ws.getCell('B4').value).toBe('Member 1');
    expect(ws.getCell('E4').value).toBe(1500);
    expect(ws.getCell('F4').value).toBe('Verified');
    expect(ws.getCell('D36').value).toBe('Total collected');
    expect(ws.getCell('E36').value).toBe(1500);
    expect(ws.getCell('D37').value).toBe('Total pending');
    expect(ws.getCell('E37').value).toBe(31 * 1500);
  });

  it('balance sheet keeps the society layout: Month name, Open Balance, Close Balance, Total Balance', async () => {
    const res = await exportXlsx(auth.t, `sheet=balance&year=${year}`);
    const ws = (await load(res)).getWorksheet('Account Balance');
    expect(ws.getCell('A1').value).toBe(`Account Balance (${year})`);
    expect([1, 2, 3, 4].map((c) => ws.getCell(3, c).value)).toEqual(['Month name', 'Open Balance', 'Close Balance', 'Total Balance']);
    let found = false;
    ws.eachRow((row, n) => {
      if (n < 4) return;
      if (String(row.getCell(2).value).startsWith('01-') && String(row.getCell(2).value).endsWith(`-${year}`) && String(row.getCell(2).value).includes(`-${period.slice(5)}-`)) {
        found = true;
        expect(String(row.getCell(3).value)).toMatch(/^\d{2}-\d{2}-\d{4}$/);
        expect(row.getCell(4).value).toBe(1600); // 500 opening + 1500 collected - 400 spent
        expect(row.getCell(5).value).toBe(500);
        expect(row.getCell(6).value).toBe(1500);
        expect(row.getCell(7).value).toBe(400);
      }
    });
    expect(found).toBe(true);
  });

  it('"all" gives a workbook with the three sheets', async () => {
    const res = await exportXlsx(auth.a, `sheet=all&year=${year}&month=${period}`);
    expect(res.status).toBe(200);
    expect((await load(res)).worksheets.map((w) => w.name)).toEqual(['Maintenance Collection', 'Monthly Expense', 'Account Balance']);
  });

  it('members cannot export; bad input is rejected', async () => {
    expect((await exportXlsx(auth.m, 'sheet=all')).status).toBe(403);
    expect((await exportXlsx(auth.t, 'sheet=../../etc')).status).toBe(400);
    expect((await exportXlsx(auth.t, 'year=1800')).status).toBe(400);
  });

  it('Society Admin can create a Treasurer; the new person sets a password with the link and logs in', async () => {
    const r = await request(app).post('/api/users').set(auth.a).send({ name: 'New Treasurer', email: 'nt@x.org', role: 'treasurer' });
    expect(r.status).toBe(201);
    expect(r.body.user.role).toBe('treasurer');
    expect(r.body.inviteLink).toContain('?reset='); // no email server in tests, so the link is handed to the creator
    const token = new URL(r.body.inviteLink).searchParams.get('reset');
    const set = await request(app).post('/api/auth/reset-password').send({ token, newPassword: 'Brand@New123' });
    expect(set.status).toBe(200);
    const again = await request(app).post('/api/auth/reset-password').send({ token, newPassword: 'Other@New123' });
    expect(again.status).toBe(400); // single use
    const ok = await request(app).post('/api/auth/login').send({ email: 'nt@x.org', password: 'Brand@New123' });
    expect(ok.status).toBe(200);
    expect(ok.body.user.permissions).toContain('payments:record');
  });

  it('a new link can be issued, but only for users the caller may manage', async () => {
    const users = (await request(app).get('/api/users').set(auth.a)).body.users;
    const nt = users.find((u) => u.email === 'nt@x.org');
    const r = await request(app).post(`/api/users/${nt._id}/invite`).set(auth.a).send();
    expect(r.status).toBe(200);
    expect(r.body.inviteLink).toContain('?reset=');
    const adminUser = users.find((u) => u.email === 'a@x.org');
    expect((await request(app).post(`/api/users/${adminUser._id}/invite`).set(auth.t).send()).status).toBe(403);
    expect((await request(app).post(`/api/users/${nt._id}/invite`).set(auth.m).send()).status).toBe(403);
  });

  it('opening balance can be set only by roles with accounts:write', async () => {
    expect((await request(app).patch('/api/society/opening-balance').set(auth.m).send({ amount: 1, month: period })).status).toBe(403);
  });
});
