// Real-world rules of the society: Rs 1500 flat, cash only, only the Treasurer records, no late fee.
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Bill } from '../src/models/Bill.js';
import { Member } from '../src/models/Member.js';
import { Payment } from '../src/models/Payment.js';
import { Society } from '../src/models/Society.js';
import { User } from '../src/models/User.js';
import { currentPeriod, periodIndex } from '../src/services/dates.js';
import { hashPassword } from '../src/utils/password.js';

const run = process.env.MONGODB_TEST_URI ? describe : describe.skip;
const PASS = 'Kalyan@2026';
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]).toString('base64');

run('society rules: members, bills, cash, expenses', () => {
  const app = createApp();
  let socA, socB, tokens = {}, memberA1, memberB1;

  const login = async (email) => {
    const r = await request(app).post('/api/auth/login').send({ email, password: PASS });
    expect(r.status).toBe(200);
    return { Authorization: `Bearer ${r.body.accessToken}` };
  };

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_TEST_URI);
    await mongoose.connection.dropDatabase();
    await Promise.all([Member, Bill, Payment, Society, User].map((m) => m.syncIndexes()));
    const passwordHash = await hashPassword(PASS);
    socA = await Society.create({ name: 'A', regNo: 'A', status: 'active' });
    socB = await Society.create({ name: 'B', regNo: 'B', status: 'active' });
    const mk = (name, email, role, societyId) => User.create({ name, email, role, societyId, passwordHash });
    const memUserA = await mk('Mem A1', 'ma1@x.org', 'member', socA._id);
    const memUserA2 = await mk('Mem A2', 'ma2@x.org', 'member', socA._id);
    await mk('Treasurer A', 'ta@x.org', 'treasurer', socA._id);
    await mk('Admin A', 'aa@x.org', 'society_admin', socA._id);
    await mk('Treasurer B', 'tb@x.org', 'treasurer', socB._id);
    memberA1 = await Member.create({ societyId: socA._id, memberCode: 'K1', unit: '1', name: 'Mem A1', userId: memUserA._id });
    await Member.create({ societyId: socA._id, memberCode: 'K2', unit: '2', name: 'Mem A2', userId: memUserA2._id });
    memberB1 = await Member.create({ societyId: socB._id, memberCode: 'K1', unit: '1', name: 'Mem B1' });
    for (const [k, e] of Object.entries({ tA: 'ta@x.org', aA: 'aa@x.org', mA: 'ma1@x.org', mA2: 'ma2@x.org', tB: 'tb@x.org' })) tokens[k] = await login(e);
  });
  afterAll(async () => { await mongoose.disconnect(); });

  const period = currentPeriod();

  it('bulk import adds members and skips duplicate bungalow numbers', async () => {
    const r = await request(app).post('/api/members/bulk').set(tokens.tA).send({
      rows: [{ unit: '3', name: 'Three' }, { unit: '4', name: 'Four' }, { unit: '1', name: 'Dup' }, { unit: '3', name: 'Dup2' }],
    });
    expect(r.status).toBe(201);
    expect(r.body.created).toBe(2);
    expect(r.body.skipped.length).toBe(2);
  });

  it('a member cannot list or add members', async () => {
    expect((await request(app).get('/api/members').set(tokens.mA)).status).toBe(403);
    expect((await request(app).post('/api/members').set(tokens.mA).send({ unit: '9', name: 'X Y' })).status).toBe(403);
  });

  it('generates one Rs 1500 bill per member and never duplicates', async () => {
    const r1 = await request(app).post('/api/bills/generate').set(tokens.tA).send({ period });
    expect(r1.status).toBe(201);
    expect(r1.body.created).toBe(4);
    const r2 = await request(app).post('/api/bills/generate').set(tokens.tA).send({ period });
    expect(r2.body.created).toBe(0);
    const list = await request(app).get(`/api/bills?period=${period}`).set(tokens.tA);
    expect(list.body.bills).toHaveLength(4);
    expect(list.body.bills.every((b) => b.amount === 1500)).toBe(true);
  });

  it('rejects far-future periods', async () => {
    const [y, m] = period.split('-').map(Number);
    const far = `${y + 1}-${String(m).padStart(2, '0')}`;
    expect(periodIndex(far) - periodIndex(period)).toBe(12);
    expect((await request(app).post('/api/bills/generate').set(tokens.tA).send({ period: far })).status).toBe(400);
  });

  it('only the Treasurer can record cash: admin and member get 403', async () => {
    const bills = (await request(app).get(`/api/bills?period=${period}`).set(tokens.tA)).body.bills;
    const id = bills[0].id ?? bills[0]._id;
    expect((await request(app).post(`/api/bills/${id}/pay`).set(tokens.aA).send({})).status).toBe(403);
    expect((await request(app).post(`/api/bills/${id}/pay`).set(tokens.mA).send({})).status).toBe(403);
  });

  it('records cash with a numbered receipt; second payment of the same bill is refused', async () => {
    const bills = (await request(app).get(`/api/bills?period=${period}`).set(tokens.tA)).body.bills;
    const id = bills[0].id ?? bills[0]._id;
    const r = await request(app).post(`/api/bills/${id}/pay`).set(tokens.tA).send({});
    expect(r.status).toBe(201);
    expect(r.body.payment.receiptNo).toMatch(/^RCP-\d{4}-0001$/);
    expect(r.body.payment.amount).toBe(1500);
    const again = await request(app).post(`/api/bills/${id}/pay`).set(tokens.tA).send({});
    expect(again.status).toBe(409);
  });

  it('two simultaneous clicks create exactly one receipt', async () => {
    const bills = (await request(app).get(`/api/bills?period=${period}`).set(tokens.tA)).body.bills;
    const unpaid = bills.find((b) => b.status === 'unpaid');
    const id = unpaid.id ?? unpaid._id;
    const [a, b] = await Promise.all([
      request(app).post(`/api/bills/${id}/pay`).set(tokens.tA).send({}),
      request(app).post(`/api/bills/${id}/pay`).set(tokens.tA).send({}),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(await Payment.countDocuments({ billId: id, status: 'received' })).toBe(1);
  });

  it('a member sees only their own bills', async () => {
    const r = await request(app).get('/api/bills/mine').set(tokens.mA);
    expect(r.status).toBe(200);
    expect(r.body.bills.every((b) => b.unit === '1')).toBe(true);
    const other = await request(app).get('/api/bills/mine').set(tokens.mA2);
    expect(other.body.bills.every((b) => b.unit === '2')).toBe(true);
    expect((await request(app).get('/api/bills').set(tokens.mA)).status).toBe(403);
  });

  it("another society's Treasurer cannot see or pay our bills", async () => {
    const bills = (await request(app).get(`/api/bills?period=${period}`).set(tokens.tA)).body.bills;
    const unpaid = bills.find((b) => b.status === 'unpaid');
    const id = unpaid.id ?? unpaid._id;
    expect((await request(app).post(`/api/bills/${id}/pay`).set(tokens.tB).send({})).status).toBe(404);
    expect((await request(app).get(`/api/bills?period=${period}`).set(tokens.tB)).body.bills).toHaveLength(0);
  });

  it('reversing a wrong receipt re-opens the bill and keeps the old receipt on record', async () => {
    const bills = (await request(app).get(`/api/bills?period=${period}`).set(tokens.tA)).body.bills;
    const paid = bills.find((b) => b.status === 'paid');
    const id = paid.id ?? paid._id;
    expect((await request(app).post(`/api/bills/${id}/reverse`).set(tokens.tA).send({ reason: 'x' })).status).toBe(400);
    const r = await request(app).post(`/api/bills/${id}/reverse`).set(tokens.tA).send({ reason: 'Entered on wrong bungalow' });
    expect(r.status).toBe(200);
    const bill = await Bill.findById(id);
    expect(bill.status).toBe('unpaid');
    expect(await Payment.countDocuments({ billId: id, status: 'reversed' })).toBe(1);
    const repay = await request(app).post(`/api/bills/${id}/pay`).set(tokens.tA).send({});
    expect(repay.status).toBe(201);
    expect(repay.body.payment.receiptNo).not.toBe(paid.receiptNo); // receipt numbers are never reused
  });

  it('an overdue bill shows as overdue but never gets a late fee', async () => {
    const [y, m] = period.split('-').map(Number);
    const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
    expect((await request(app).post('/api/bills/generate').set(tokens.tA).send({ period: prev })).status).toBe(201);
    const bills = (await request(app).get(`/api/bills?period=${prev}`).set(tokens.tA)).body.bills;
    expect(bills.every((b) => b.displayStatus === 'overdue' && b.amount === 1500)).toBe(true);
  });

  it('expense with a bill file: member can view and download, cannot post', async () => {
    const post = await request(app).post('/api/expenses').set(tokens.tA).send({
      date: new Date().toISOString().slice(0, 10), category: 'Security', vendor: 'ABC Security',
      description: 'Guard salary for the month', amount: 9000,
      attachment: { filename: 'bill.png', dataBase64: PNG },
    });
    expect(post.status).toBe(201);
    expect(post.body.expense.voucherNo).toMatch(/^VCH-\d{4}-0001$/);
    const id = post.body.expense._id;

    const list = await request(app).get('/api/expenses').set(tokens.mA);
    expect(list.status).toBe(200);
    expect(list.body.expenses).toHaveLength(1);
    const file = await request(app).get(`/api/expenses/${id}/attachment`).set(tokens.mA);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('image/png');

    const denied = await request(app).post('/api/expenses').set(tokens.mA).send({
      date: '2026-12-01', category: 'Security', vendor: 'X Y', description: 'abc', amount: 5,
    });
    expect(denied.status).toBe(403);
    // other society's users cannot read it
    expect((await request(app).get(`/api/expenses/${id}/attachment`).set(tokens.tB)).status).toBe(404);
    expect((await request(app).get('/api/expenses').set(tokens.tB)).body.expenses).toHaveLength(0);
  });

  it('refuses disguised or oversized uploads', async () => {
    const base = { date: '2026-12-01', category: 'Repairs', vendor: 'Vendor', description: 'desc here', amount: 100 };
    const fake = Buffer.from('<script>alert(1)</script>').toString('base64');
    const r1 = await request(app).post('/api/expenses').set(tokens.tA).send({ ...base, attachment: { filename: 'bill.pdf', dataBase64: fake } });
    expect(r1.status).toBe(400);
    const big = Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(3.5 * 1024 * 1024)]).toString('base64');
    const r2 = await request(app).post('/api/expenses').set(tokens.tA).send({ ...base, attachment: { filename: 'bill.pdf', dataBase64: big } });
    expect(r2.status).toBe(400);
  });

  it('treasurer can only manage member logins', async () => {
    const r = await request(app).post('/api/users').set(tokens.tA).send({ name: 'Boss', email: 'boss@x.org', role: 'society_admin' });
    expect(r.status).toBe(403);
    const ok = await request(app).post('/api/users').set(tokens.tA).send({ name: 'New Member', email: 'nm@x.org', role: 'member' });
    expect(ok.status).toBe(201);
  });
});
