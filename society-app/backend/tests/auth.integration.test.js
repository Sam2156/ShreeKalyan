// Integration tests need a real MongoDB. Set MONGODB_TEST_URI (e.g. a local mongod or a free Atlas test DB).
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Society } from '../src/models/Society.js';
import { User } from '../src/models/User.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { hashPassword } from '../src/utils/password.js';

const run = process.env.MONGODB_TEST_URI ? describe : describe.skip;

run('auth + society isolation', () => {
  const app = createApp();
  const PASS = 'Kalyan@2026';
  let socA, socB, adminA, adminB, memberA;

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_TEST_URI);
    await mongoose.connection.dropDatabase();
    const passwordHash = await hashPassword(PASS);
    socA = await Society.create({ name: 'A Society', regNo: 'A-1', status: 'active' });
    socB = await Society.create({ name: 'B Society', regNo: 'B-1', status: 'active' });
    adminA = await User.create({ name: 'Admin A', email: 'a@x.org', role: 'society_admin', societyId: socA._id, passwordHash });
    adminB = await User.create({ name: 'Admin B', email: 'b@x.org', role: 'society_admin', societyId: socB._id, passwordHash });
    memberA = await User.create({ name: 'Member A', email: 'm@x.org', role: 'member', societyId: socA._id, passwordHash });
  });
  afterAll(async () => { await mongoose.disconnect(); });

  const login = (email, password = PASS, portal) =>
    request(app).post('/api/auth/login').send({ email, password, portal });

  it('logs in and returns an access token and an HttpOnly cookie', async () => {
    const res = await login('a@x.org');
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('gives the same error for wrong password and unknown email', async () => {
    const a = await login('a@x.org', 'Wrong@1234');
    const b = await login('nobody@x.org', 'Wrong@1234');
    expect(a.status).toBe(401);
    expect(a.body.error.message).toBe(b.body.error.message);
  });

  it('blocks NoSQL injection in login', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });

  it('rejects a wrong portal selection', async () => {
    const res = await login('m@x.org', PASS, 'Society Admin');
    expect(res.status).toBe(401);
  });

  it('locks the account after repeated failures', async () => {
    for (let i = 0; i < 5; i++) await login('m@x.org', 'Wrong@1234');
    const res = await login('m@x.org');
    expect(res.status).toBe(429);
    await User.updateOne({ _id: memberA._id }, { lockUntil: null, failedLoginCount: 0 });
  });

  it('refresh rotates the token and detects reuse', async () => {
    const first = await login('a@x.org');
    const cookie1 = first.headers['set-cookie'][0].split(';')[0];
    const r1 = await request(app).post('/api/auth/refresh').set('X-Requested-With', 'XMLHttpRequest').set('Cookie', cookie1);
    expect(r1.status).toBe(200);
    const cookie2 = r1.headers['set-cookie'][0].split(';')[0];
    const reuse = await request(app).post('/api/auth/refresh').set('X-Requested-With', 'XMLHttpRequest').set('Cookie', cookie1);
    expect(reuse.status).toBe(401);
    const afterReuse = await request(app).post('/api/auth/refresh').set('X-Requested-With', 'XMLHttpRequest').set('Cookie', cookie2);
    expect(afterReuse.status).toBe(401); // whole chain revoked
  });

  it('refresh without the CSRF header is rejected', async () => {
    const res = await request(app).post('/api/auth/refresh');
    expect(res.status).toBe(403);
  });

  it('a member cannot list users (permission check)', async () => {
    const { body } = await login('m@x.org');
    const res = await request(app).get('/api/users').set('Authorization', `Bearer ${body.accessToken}`);
    expect(res.status).toBe(403);
  });

  it('society A admin only sees society A users', async () => {
    const { body } = await login('a@x.org');
    const res = await request(app).get('/api/users').set('Authorization', `Bearer ${body.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.users.every((u) => String(u.societyId) === String(socA._id))).toBe(true);
  });

  it('IDOR: admin A cannot modify a user of society B', async () => {
    const { body } = await login('a@x.org');
    const res = await request(app).patch(`/api/users/${adminB._id}`).set('Authorization', `Bearer ${body.accessToken}`).send({ status: 'suspended' });
    expect(res.status).toBe(404);
    expect((await User.findById(adminB._id)).status).toBe('active');
  });

  it('cannot create a super_admin or inject societyId', async () => {
    const { body } = await login('a@x.org');
    const auth = { Authorization: `Bearer ${body.accessToken}` };
    const r1 = await request(app).post('/api/users').set(auth).send({ name: 'Evil', email: 'e@x.org', role: 'super_admin' });
    expect(r1.status).toBe(403);
    const r2 = await request(app).post('/api/users').set(auth).send({ name: 'Evil', email: 'e2@x.org', role: 'member', societyId: String(socB._id) });
    expect(r2.status).toBe(400); // unknown key rejected
  });

  it('society admin cannot reach platform routes', async () => {
    const { body } = await login('a@x.org');
    const res = await request(app).get('/api/platform/societies').set('Authorization', `Bearer ${body.accessToken}`);
    expect(res.status).toBe(403);
  });

  it('deactivating a user kills their access immediately', async () => {
    const { body } = await login('m@x.org');
    await User.updateOne({ _id: memberA._id }, { status: 'inactive' });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.accessToken}`);
    expect(res.status).toBe(403);
    await User.updateOne({ _id: memberA._id }, { status: 'active' });
  });

  it('audit logs cannot be modified or deleted', async () => {
    await expect(AuditLog.deleteMany({})).rejects.toThrow('immutable');
    await expect(AuditLog.updateOne({}, { action: 'x' })).rejects.toThrow('immutable');
  });
});
