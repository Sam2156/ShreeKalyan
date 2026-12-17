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

run('only the Super Admin sets the default monthly amount', () => {
  const app = createApp();
  let soc, auth = {};
  const period = currentPeriod();
  const login = async (email) => {
    const r = await request(app).post('/api/auth/login').send({ email, password: PASS });
    expect(r.status).toBe(200);
    return { Authorization: `Bearer ${r.body.accessToken}` };
  };

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_TEST_URI);
    await mongoose.connection.dropDatabase();
    const passwordHash = await hashPassword(PASS);
    soc = await Society.create({ name: 'S', regNo: 'S1', status: 'active' });
    await User.create({ name: 'Super', email: 'su@x.org', role: 'super_admin', passwordHash });
    await User.create({ name: 'Admin', email: 'ad@x.org', role: 'society_admin', societyId: soc._id, passwordHash });
    await User.create({ name: 'Treasurer', email: 'tr@x.org', role: 'treasurer', societyId: soc._id, passwordHash });
    await Member.create({ societyId: soc._id, memberCode: 'K1', unit: '1', name: 'One' });
    for (const [k, e] of Object.entries({ su: 'su@x.org', ad: 'ad@x.org', tr: 'tr@x.org' })) auth[k] = await login(e);
  });
  afterAll(async () => { await mongoose.disconnect(); });

  it('Society Admin and Treasurer cannot change the amount', async () => {
    for (const who of ['ad', 'tr']) {
      expect((await request(app).patch('/api/society').set(auth[who]).send({ maintenanceAmount: 1 })).status).toBe(404);
      expect((await request(app).patch(`/api/platform/societies/${soc._id}/settings`).set(auth[who]).send({ maintenanceAmount: 1 })).status).toBe(403);
    }
    expect((await Society.findById(soc._id)).maintenanceAmount).toBe(1500);
  });

  it('Super Admin changes it; new bills use the new amount', async () => {
    const r = await request(app).patch(`/api/platform/societies/${soc._id}/settings`).set(auth.su).send({ maintenanceAmount: 1800 });
    expect(r.status).toBe(200);
    expect(r.body.society.maintenanceAmount).toBe(1800);
    await request(app).post('/api/bills/generate').set(auth.tr).send({ period });
    const bills = (await request(app).get(`/api/bills?period=${period}`).set(auth.tr)).body.bills;
    expect(bills[0].amount).toBe(1800);
  });

  it('rejects bad values and unknown fields', async () => {
    const url = `/api/platform/societies/${soc._id}/settings`;
    expect((await request(app).patch(url).set(auth.su).send({ maintenanceAmount: -5 })).status).toBe(400);
    expect((await request(app).patch(url).set(auth.su).send({ regNo: 'hack' })).status).toBe(400);
    expect((await request(app).patch(url).set(auth.su).send({})).status).toBe(400);
  });
});
