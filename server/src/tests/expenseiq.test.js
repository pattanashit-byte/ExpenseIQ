require('dotenv').config();
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const connectDB = require('../config/db');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');

jest.setTimeout(30000);

describe('ExpenseIQ Full-Stack Backend API Test Suite', () => {
  const ts = Date.now();
  const userAEmail = `jest_a_${ts}@example.com`;
  const userBEmail = `jest_b_${ts}@example.com`;

  let tokenA;
  let tokenB;
  let userAId;
  let userBId;
  let expenseTxId;
  let foodBudgetId;

  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    const ids = [userAId, userBId].filter(Boolean);
    if (ids.length > 0) {
      await Promise.all([
        Budget.deleteMany({ userId: { $in: ids } }),
        Transaction.deleteMany({ userId: { $in: ids } }),
        User.deleteMany({ _id: { $in: ids } }),
      ]);
    }
    await mongoose.connection.close();
  });

  describe('1. Health, Security Headers & Standardized 404', () => {
    it('returns 200 and Helmet security headers on /api/health', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.database).toBe('connected');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });

    it('returns standardized 404 JSON for unknown routes', async () => {
      const res = await request(app).get('/api/does-not-exist');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('2. Authentication & Invalid Input Tests', () => {
    it('rejects invalid registration input with 400 Zod validation errors', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: '123',
      });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(Array.isArray(res.body.errors)).toBe(true);
    });

    it('registers User A and User B with hashed passwords and returns JWTs', async () => {
      const resA = await request(app).post('/api/auth/register').send({
        name: 'Alice Jest',
        email: userAEmail,
        password: 'password123',
      });
      expect(resA.status).toBe(201);
      expect(resA.body.data.token).toBeTruthy();
      expect(resA.body.data.user.password).toBeUndefined();
      tokenA = resA.body.data.token;
      userAId = resA.body.data.user._id;

      const resB = await request(app).post('/api/auth/register').send({
        name: 'Bob Jest',
        email: userBEmail,
        password: 'password123',
      });
      expect(resB.status).toBe(201);
      tokenB = resB.body.data.token;
      userBId = resB.body.data.user._id;
    });

    it('blocks duplicate email registration with 409', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Dup',
        email: userAEmail,
        password: 'password123',
      });
      expect(res.status).toBe(409);
    });

    it('rejects invalid password on login with 401 and succeeds with valid password', async () => {
      const bad = await request(app).post('/api/auth/login').send({
        email: userAEmail,
        password: 'wrongpassword',
      });
      expect(bad.status).toBe(401);

      const good = await request(app).post('/api/auth/login').send({
        email: userAEmail,
        password: 'password123',
      });
      expect(good.status).toBe(200);
      expect(good.body.data.token).toBeTruthy();
    });

    it('blocks unauthorized access to protected routes without or with bad JWT', async () => {
      const noToken = await request(app).get('/api/auth/me');
      const badToken = await request(app)
        .get('/api/transactions')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(noToken.status).toBe(401);
      expect(badToken.status).toBe(401);
    });

    it('returns authenticated user on GET /api/auth/me', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(res.status).toBe(200);
      expect(res.body.data.user.email).toBe(userAEmail);
    });
  });

  describe('3. Transaction CRUD, Filtering & Ownership Tests', () => {
    it('rejects invalid transaction (negative amount / mismatched category)', async () => {
      const res = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Invalid',
          amount: -100,
          type: 'expense',
          category: 'Salary',
          date: '2026-12-10',
        });
      expect(res.status).toBe(400);
    });

    it('creates income and expense transactions for User A', async () => {
      const inc = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Dec Salary',
          amount: 80000,
          type: 'income',
          category: 'Salary',
          date: '2026-12-01',
        });
      expect(inc.status).toBe(201);

      const exp = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Supermarket Groceries',
          amount: 4500,
          type: 'expense',
          category: 'Food',
          date: '2026-12-10',
          description: 'Weekly groceries',
        });
      expect(exp.status).toBe(201);
      expenseTxId = exp.body.data.transaction._id;
    });

    it('supports search and filters on GET /api/transactions', async () => {
      const res = await request(app)
        .get('/api/transactions?type=expense&search=groceries&startDate=2026-12-01&endDate=2026-12-31')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(res.status).toBe(200);
      expect(res.body.data.transactions.length).toBe(1);
      expect(res.body.data.transactions[0].title).toBe('Supermarket Groceries');
    });

    it('enforces ownership: User B cannot read, update, or delete User A transactions', async () => {
      const g = await request(app)
        .get(`/api/transactions/${expenseTxId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      const p = await request(app)
        .put(`/api/transactions/${expenseTxId}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ amount: 1 });
      const d = await request(app)
        .delete(`/api/transactions/${expenseTxId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(g.status).toBe(404);
      expect(p.status).toBe(404);
      expect(d.status).toBe(404);
    });

    it('updates transaction for owner and rejects malformed ObjectId with 400', async () => {
      const upd = await request(app)
        .put(`/api/transactions/${expenseTxId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ amount: 4600 });
      expect(upd.status).toBe(200);
      expect(upd.body.data.transaction.amount).toBe(4600);

      const badId = await request(app)
        .get('/api/transactions/not-a-valid-id')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(badId.status).toBe(400);
    });
  });

  describe('4. Budget API & Duplicate Prevention Tests', () => {
    it('creates a monthly budget and prevents duplicates with 409', async () => {
      const created = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ category: 'Food', monthlyLimit: 5000, month: 12, year: 2026 });
      expect(created.status).toBe(201);
      foodBudgetId = created.body.data.budget._id;

      const dup = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ category: 'Food', monthlyLimit: 7000, month: 12, year: 2026 });
      expect(dup.status).toBe(409);
    });

    it('calculates spent, remaining, utilizationPercentage, and warning status accurately', async () => {
      const res = await request(app)
        .get('/api/budgets?month=12&year=2026')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(res.status).toBe(200);
      const food = res.body.data.budgets[0];
      expect(food.spent).toBe(4600);
      expect(food.remaining).toBe(400);
      expect(food.utilizationPercentage).toBe(92);
      expect(food.status).toBe('warning');
    });

    it('blocks User B from modifying or deleting User A budget', async () => {
      const p = await request(app)
        .put(`/api/budgets/${foodBudgetId}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ monthlyLimit: 9000 });
      const d = await request(app)
        .delete(`/api/budgets/${foodBudgetId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(p.status).toBe(404);
      expect(d.status).toBe(404);
    });
  });

  describe('5. Dashboard, Analytics & Reports (Including CSV Export) Tests', () => {
    it('returns accurate Dashboard summary and recent transactions', async () => {
      const sum = await request(app)
        .get('/api/dashboard/summary?month=12&year=2026')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(sum.status).toBe(200);
      expect(sum.body.data.totals.totalIncome).toBe(80000);
      expect(sum.body.data.totals.totalExpenses).toBe(4600);
      expect(sum.body.data.totals.availableBalance).toBe(75400);
      expect(sum.body.data.totals.monthlySavings).toBe(75400);

      const recent = await request(app)
        .get('/api/dashboard/recent-transactions?limit=5')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(recent.status).toBe(200);
      expect(recent.body.data.transactions.length).toBe(2);
    });

    it('returns accurate Analytics overview, 12-month series, and category breakdown', async () => {
      const ov = await request(app)
        .get('/api/analytics/overview?period=monthly&month=12&year=2026')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(ov.status).toBe(200);
      expect(ov.body.data.overview.netSavings).toBe(75400);

      const mo = await request(app)
        .get('/api/analytics/monthly?year=2026')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(mo.status).toBe(200);
      expect(mo.body.data.months.length).toBe(12);

      const cat = await request(app)
        .get('/api/analytics/categories?period=monthly&month=12&year=2026&type=expense')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(cat.status).toBe(200);
      expect(cat.body.data.categories[0].category).toBe('Food');
    });

    it('returns accurate Monthly Report, Yearly Report, and downloadable CSV', async () => {
      const mRep = await request(app)
        .get('/api/reports/monthly?month=12&year=2026')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(mRep.status).toBe(200);
      expect(mRep.body.data.summary.netSavings).toBe(75400);

      const yRep = await request(app)
        .get('/api/reports/yearly?year=2026')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(yRep.status).toBe(200);
      expect(yRep.body.data.summary.totalIncome).toBe(80000);

      const csv = await request(app)
        .get('/api/reports/export?type=monthly&month=12&year=2026')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(csv.status).toBe(200);
      expect(csv.headers['content-type']).toContain('text/csv');
      expect(csv.text).toContain('Date,Title,Type,Category,Amount,Description');
      expect(csv.text).toContain('Supermarket Groceries');
    });

    it('deletes User A transaction and budget cleanly', async () => {
      const dTx = await request(app)
        .delete(`/api/transactions/${expenseTxId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      const dBg = await request(app)
        .delete(`/api/budgets/${foodBudgetId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(dTx.status).toBe(200);
      expect(dBg.status).toBe(200);
    });
  });
});
