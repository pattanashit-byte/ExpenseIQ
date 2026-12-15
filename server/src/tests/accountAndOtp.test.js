require('dotenv').config();
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const connectDB = require('../config/db');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const OtpVerification = require('../models/OtpVerification');
const smsService = require('../services/smsService');

jest.setTimeout(40000);

describe('Account Settings, Profile Management & Mobile OTP Security Suite', () => {
  const ts = Date.now();
  const emailA = `acct_a_${ts}@example.com`;
  const newEmailA = `acct_a_new_${ts}@example.com`;
  const emailB = `acct_b_${ts}@example.com`;
  const mobileA = `+9198${String(ts).slice(-8)}`;
  const unverifiedMobile = `+9197${String(ts).slice(-8)}`;

  let tokenA;
  let tokenB;
  let userAId;
  let userBId;
  let capturedOtp = null;
  let smsSpy;

  beforeAll(async () => {
    await connectDB();
    smsSpy = jest
      .spyOn(smsService, 'sendOtpNotification')
      .mockImplementation(async ({ otp }) => {
        capturedOtp = otp;
        return { delivered: true, provider: 'test_mock' };
      });
  });

  afterAll(async () => {
    smsSpy.mockRestore();
    const ids = [userAId, userBId].filter(Boolean);
    if (ids.length > 0) {
      await Promise.all([
        OtpVerification.deleteMany({ userId: { $in: ids } }),
        Budget.deleteMany({ userId: { $in: ids } }),
        Transaction.deleteMany({ userId: { $in: ids } }),
        User.deleteMany({ _id: { $in: ids } }),
      ]);
    }
    await mongoose.connection.close();
  });

  it('registers two users and seeds a transaction & budget for User A', async () => {
    const resA = await request(app).post('/api/auth/register').send({
      name: 'Alice Original',
      email: emailA,
      password: 'Password@123',
    });
    expect(resA.status).toBe(201);
    tokenA = resA.body.data.token;
    userAId = resA.body.data.user._id;

    const resB = await request(app).post('/api/auth/register').send({
      name: 'Bob Other',
      email: emailB,
      password: 'Password@123',
    });
    expect(resB.status).toBe(201);
    tokenB = resB.body.data.token;
    userBId = resB.body.data.user._id;

    const tx = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Seed Expense',
        amount: 1200,
        type: 'expense',
        category: 'Food',
        date: '2026-12-10',
      });
    expect(tx.status).toBe(201);

    const bg = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ category: 'Food', monthlyLimit: 5000, month: 12, year: 2026 });
    expect(bg.status).toBe(201);
  });

  it('blocks unauthorized profile access and updates profile name for authenticated user', async () => {
    const unauth = await request(app).get('/api/users/profile');
    expect(unauth.status).toBe(401);

    const upd = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Alice Updated', bio: 'Building ExpenseIQ' });
    expect(upd.status).toBe(200);
    expect(upd.body.data.user.name).toBe('Alice Updated');
    expect(upd.body.data.user.password).toBeUndefined();
  });

  it('rejects email already used by another account and completes verified email change', async () => {
    const conflict = await request(app)
      .post('/api/users/change-email')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ newEmail: emailB });
    expect(conflict.status).toBe(409);

    capturedOtp = null;
    const reqChange = await request(app)
      .post('/api/users/change-email')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ newEmail: newEmailA });
    expect(reqChange.status).toBe(200);
    expect(reqChange.body.data.otp).toBeUndefined();
    expect(capturedOtp).toMatch(/^\d{6}$/);

    const ver = await request(app)
      .post('/api/users/verify-email')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ otp: capturedOtp });
    expect(ver.status).toBe(200);
    expect(ver.body.data.user.email).toBe(newEmailA);
    expect(ver.body.data.user.emailVerified).toBe(true);
  });

  it('validates strong passwords, blocks wrong current/mismatched/reused passwords, and invalidates old JWT on change', async () => {
    const weak = await request(app)
      .put('/api/users/change-password')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        currentPassword: 'Password@123',
        newPassword: 'weak',
        confirmPassword: 'weak',
      });
    expect(weak.status).toBe(400);

    const mismatch = await request(app)
      .put('/api/users/change-password')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        currentPassword: 'Password@123',
        newPassword: 'NewStrong@123',
        confirmPassword: 'Different@123',
      });
    expect(mismatch.status).toBe(400);

    const wrongCurr = await request(app)
      .put('/api/users/change-password')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        currentPassword: 'WrongPassword@1',
        newPassword: 'NewStrong@123',
        confirmPassword: 'NewStrong@123',
      });
    expect(wrongCurr.status).toBe(401);

    const reuse = await request(app)
      .put('/api/users/change-password')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        currentPassword: 'Password@123',
        newPassword: 'Password@123',
        confirmPassword: 'Password@123',
      });
    expect(reuse.status).toBe(400);

    const oldToken = tokenA;
    // Wait 1.1s so new passwordChangedAt is strictly after oldToken.iat
    await new Promise((r) => setTimeout(r, 1100));

    const ok = await request(app)
      .put('/api/users/change-password')
      .set('Authorization', `Bearer ${oldToken}`)
      .send({
        currentPassword: 'Password@123',
        newPassword: 'NewStrong@123',
        confirmPassword: 'NewStrong@123',
      });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTruthy();
    tokenA = ok.body.data.token;

    // Old JWT must now be rejected
    const staleRes = await request(app)
      .get('/api/users/profile')
      .set('Authorization', `Bearer ${oldToken}`);
    expect(staleRes.status).toBe(401);
  });

  it('verifies mobile number via OTP, blocks duplicate verified mobile, and enforces cooldown', async () => {
    capturedOtp = null;
    const reqMob = await request(app)
      .post('/api/users/change-mobile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ mobileNumber: mobileA });
    expect(reqMob.status).toBe(200);
    expect(capturedOtp).toMatch(/^\d{6}$/);

    // Immediate resend must hit 429 cooldown
    const cooldownRes = await request(app)
      .post('/api/users/change-mobile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ mobileNumber: mobileA });
    expect(cooldownRes.status).toBe(429);

    const verMob = await request(app)
      .post('/api/users/verify-mobile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ otp: capturedOtp });
    expect(verMob.status).toBe(200);
    expect(verMob.body.data.user.mobileNumber).toBe(mobileA);
    expect(verMob.body.data.user.mobileVerified).toBe(true);

    // User B cannot claim User A's verified mobile number
    const dupMob = await request(app)
      .post('/api/users/change-mobile')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ mobileNumber: mobileA });
    expect(dupMob.status).toBe(409);
  });

  it('prevents OTP login for unverified mobile, enforces wrong OTP, max attempts, expired OTP, and single-use', async () => {
    // Unverified mobile gets generic 200 on send-otp (no enumeration) and 401 on verify
    capturedOtp = null;
    const unvSend = await request(app)
      .post('/api/auth/send-otp')
      .send({ mobileNumber: unverifiedMobile });
    expect(unvSend.status).toBe(200);
    expect(capturedOtp).toBeNull();

    const unvVer = await request(app)
      .post('/api/auth/verify-otp')
      .send({ mobileNumber: unverifiedMobile, otp: '123456' });
    expect(unvVer.status).toBe(401);

    // Send real login OTP to verified mobileA
    const send1 = await request(app)
      .post('/api/auth/send-otp')
      .send({ mobileNumber: mobileA });
    expect(send1.status).toBe(200);
    expect(capturedOtp).toMatch(/^\d{6}$/);

    // Test 5 wrong attempts => 5th locks out with 429
    const wrongCode = capturedOtp === '000000' ? '111111' : '000000';
    for (let i = 0; i < 4; i += 1) {
      const w = await request(app)
        .post('/api/auth/verify-otp')
        .send({ mobileNumber: mobileA, otp: wrongCode });
      expect(w.status).toBe(400);
    }
    const fifth = await request(app)
      .post('/api/auth/verify-otp')
      .send({ mobileNumber: mobileA, otp: wrongCode });
    expect(fifth.status).toBe(429);

    // Clear cooldown in DB to test expiration and valid single-use login
    await OtpVerification.deleteMany({ target: mobileA, purpose: 'login_otp' });
    await request(app).post('/api/auth/send-otp').send({ mobileNumber: mobileA });
    const expiredOtp = capturedOtp;
    await OtpVerification.updateOne(
      { target: mobileA, purpose: 'login_otp', used: false },
      { $set: { expiresAt: new Date(Date.now() - 5000) } }
    );
    const expRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ mobileNumber: mobileA, otp: expiredOtp });
    expect(expRes.status).toBe(400);

    // Fresh OTP => valid login, then replay must fail (single-use)
    await OtpVerification.deleteMany({ target: mobileA, purpose: 'login_otp' });
    await request(app).post('/api/auth/send-otp').send({ mobileNumber: mobileA });
    const goodOtp = capturedOtp;

    const okLogin = await request(app)
      .post('/api/auth/verify-otp')
      .send({ mobileNumber: mobileA, otp: goodOtp });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.data.token).toBeTruthy();
    expect(okLogin.body.data.user.email).toBe(newEmailA);

    const replay = await request(app)
      .post('/api/auth/verify-otp')
      .send({ mobileNumber: mobileA, otp: goodOtp });
    expect(replay.status).toBe(400);

    // Verify existing transactions & budgets still belong to User A after email/mobile/password changes
    const otpToken = okLogin.body.data.token;
    const txs = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${otpToken}`);
    const bgs = await request(app)
      .get('/api/budgets?month=12&year=2026')
      .set('Authorization', `Bearer ${otpToken}`);
    expect(txs.status).toBe(200);
    expect(txs.body.data.transactions.length).toBe(1);
    expect(bgs.status).toBe(200);
    expect(bgs.body.data.budgets.length).toBe(1);
  });
});
