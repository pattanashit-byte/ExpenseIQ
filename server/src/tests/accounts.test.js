require('dotenv').config();
jest.setTimeout(30000);
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const connectDB = require('../config/db');
const User = require('../models/User');
const Account = require('../models/Account');
const Transaction = require('../models/Transaction');

describe('ExpenseIQ Multiple Accounts & Transfers API', () => {
  let tokenA;
  let tokenB;
  let userAId;
  let userBId;
  let savingsId;
  let cashId;
  let investId;
  let loanId;
  let overdraftId;

  const emailA = `acc_user_a_${Date.now()}@example.com`;
  const emailB = `acc_user_b_${Date.now()}@example.com`;

  beforeAll(async () => {
    await connectDB();
    await Account.syncIndexes();

    const resA = await request(app).post('/api/auth/register').send({
      name: 'Account User A',
      email: emailA,
      password: 'Password@123',
    });
    tokenA = resA.body.data.token;
    userAId = resA.body.data.user._id || resA.body.data.user.id;

    const resB = await request(app).post('/api/auth/register').send({
      name: 'Account User B',
      email: emailB,
      password: 'Password@123',
    });
    tokenB = resB.body.data.token;
    userBId = resB.body.data.user._id || resB.body.data.user.id;
  });

  afterAll(async () => {
    await Transaction.deleteMany({ userId: { $in: [userAId, userBId] } });
    await Account.deleteMany({ userId: { $in: [userAId, userBId] } });
    await User.deleteMany({ _id: { $in: [userAId, userBId] } });
    await mongoose.connection.close();
  });

  test('creates asset, investment, and liability accounts and computes accurate net worth', async () => {
    const s = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ group: 'Savings', name: 'SBI Savings', initialBalance: 50000 });
    expect(s.status).toBe(201);
    savingsId = s.body.data.account._id;

    const c = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ group: 'Cash', name: 'Cash Wallet', initialBalance: 5000 });
    expect(c.status).toBe(201);
    cashId = c.body.data.account._id;

    const inv = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ group: 'Investments', name: 'Mutual Funds', initialBalance: 100000 });
    expect(inv.status).toBe(201);
    investId = inv.body.data.account._id;

    const loan = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ group: 'Loan', name: 'Car Loan', initialBalance: 25000 });
    expect(loan.status).toBe(201);
    loanId = loan.body.data.account._id;

    const listRes = await request(app)
      .get('/api/accounts')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(listRes.status).toBe(200);
    const { summary } = listRes.body.data;
    // Available cash = 50000 + 5000 = 55000 (excludes Investments 100000 and Loan 25000)
    expect(summary.availableCash).toBe(55000);
    expect(summary.investmentsTotal).toBe(100000);
    expect(summary.totalAssets).toBe(155000);
    expect(summary.totalLiabilities).toBe(25000);
    expect(summary.netWorth).toBe(130000);
  });

  test('enforces strict user privacy between accounts', async () => {
    const resB = await request(app)
      .get(`/api/accounts/${savingsId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(resB.status).toBe(404);

    const editB = await request(app)
      .put(`/api/accounts/${savingsId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Hijacked' });
    expect(editB.status).toBe(404);
  });

  test('executes atomic transfer, blocks insufficient balance, and preserves overdraft rule', async () => {
    // Attempt transfer exceeding Cash Wallet balance (5000) -> blocked with 400
    const badTransfer = await request(app)
      .post('/api/accounts/transfer')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fromAccountId: cashId,
        toAccountId: savingsId,
        amount: 9000,
      });
    expect(badTransfer.status).toBe(400);

    // Valid transfer: 10000 from SBI Savings (50000 -> 40000) to Cash Wallet (5000 -> 15000)
    const okTransfer = await request(app)
      .post('/api/accounts/transfer')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fromAccountId: savingsId,
        toAccountId: cashId,
        amount: 10000,
        notes: 'ATM Withdrawal',
      });
    expect(okTransfer.status).toBe(201);
    expect(okTransfer.body.data.fromAccount.currentBalance).toBe(40000);
    expect(okTransfer.body.data.toAccount.currentBalance).toBe(15000);
    expect(okTransfer.body.data.transfer.type).toBe('transfer');

    // Overdraft account allows transfer beyond 0
    const od = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ group: 'Overdrafts', name: 'HDFC Overdraft', initialBalance: 0 });
    overdraftId = od.body.data.account._id;

    const odTransfer = await request(app)
      .post('/api/accounts/transfer')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fromAccountId: overdraftId,
        toAccountId: cashId,
        amount: 2000,
      });
    expect(odTransfer.status).toBe(201);

    // Balance history endpoint returns transfer entries
    const histRes = await request(app)
      .get(`/api/accounts/${savingsId}/history`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.balanceHistory.length).toBeGreaterThanOrEqual(1);
  });

  test('blocks deleting account linked to transactions unless archived or reassigned', async () => {
    const blocked = await request(app)
      .delete(`/api/accounts/${savingsId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('ACCOUNT_IN_USE');

    // Archive succeeds safely
    const archived = await request(app)
      .delete(`/api/accounts/${savingsId}?archive=true`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(archived.status).toBe(200);
    expect(archived.body.data.archived).toBe(true);

    // Unused account deletes cleanly
    const deletedLoan = await request(app)
      .delete(`/api/accounts/${loanId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(deletedLoan.status).toBe(200);
  });
});
