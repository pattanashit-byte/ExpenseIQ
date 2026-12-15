require('dotenv').config();
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const connectDB = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Transaction = require('../models/Transaction');

describe('ExpenseIQ Custom Category Management API', () => {
  let tokenA;
  let tokenB;
  let userAId;
  let userBId;
  let createdCategoryId;

  const emailA = `cat_user_a_${Date.now()}@example.com`;
  const emailB = `cat_user_b_${Date.now()}@example.com`;

  beforeAll(async () => {
    await connectDB();
    await Category.syncIndexes();

    const resA = await request(app).post('/api/auth/register').send({
      name: 'Category User A',
      email: emailA,
      password: 'Password@123',
    });
    tokenA = resA.body.data.token;
    userAId = resA.body.data.user._id || resA.body.data.user.id;

    const resB = await request(app).post('/api/auth/register').send({
      name: 'Category User B',
      email: emailB,
      password: 'Password@123',
    });
    tokenB = resB.body.data.token;
    userBId = resB.body.data.user._id || resB.body.data.user.id;
  });

  afterAll(async () => {
    await Transaction.deleteMany({ userId: { $in: [userAId, userBId] } });
    await Category.deleteMany({ userId: { $in: [userAId, userBId] } });
    await User.deleteMany({ _id: { $in: [userAId, userBId] } });
    await mongoose.connection.close();
  });

  test('lists default categories and creates a private custom category', async () => {
    const createRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Pet Care',
        type: 'expense',
        icon: 'Heart',
        color: '#ec4899',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.category.name).toBe('Pet Care');
    createdCategoryId = createRes.body.data.category.id;

    const listA = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listA.status).toBe(200);
    expect(listA.body.data.custom.some((c) => c.name === 'Pet Care')).toBe(true);

    // Privacy isolation: User B must not see User A custom categories
    const listB = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data.custom.some((c) => c.name === 'Pet Care')).toBe(false);
  });

  test('prevents duplicate custom or default category names for same user & type', async () => {
    const dupCustom = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'pet care', type: 'expense' });
    expect(dupCustom.status).toBe(409);

    const dupDefault = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Food', type: 'expense' });
    expect(dupDefault.status).toBe(409);
  });

  test('blocks unauthorized edit/delete by another user', async () => {
    const editByB = await request(app)
      .put(`/api/categories/${createdCategoryId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Hacked' });
    expect(editByB.status).toBe(404);

    const delByB = await request(app)
      .delete(`/api/categories/${createdCategoryId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(delByB.status).toBe(404);
  });

  test('renames category and safely blocks deletion while in use until reassigned', async () => {
    // Insert a transaction directly using this custom category
    const tx = await Transaction.create({
      userId: userAId,
      title: 'Vet Visit',
      amount: 1200,
      type: 'expense',
      category: 'Pet Care',
      date: new Date(),
    });

    // Rename category -> transaction should auto-sync
    const renameRes = await request(app)
      .put(`/api/categories/${createdCategoryId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Pets & Vet', color: '#8b5cf6' });
    expect(renameRes.status).toBe(200);

    const syncedTx = await Transaction.findById(tx._id).lean();
    expect(syncedTx.category).toBe('Pets & Vet');

    // Attempt delete without reassignment -> blocked with 409 CATEGORY_IN_USE
    const blockedDel = await request(app)
      .delete(`/api/categories/${createdCategoryId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(blockedDel.status).toBe(409);
    expect(blockedDel.body.code).toBe('CATEGORY_IN_USE');

    // Delete with reassignment to 'Other' -> succeeds and reassigns transaction
    const safeDel = await request(app)
      .delete(`/api/categories/${createdCategoryId}?reassignTo=Other`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(safeDel.status).toBe(200);

    const reassignedTx = await Transaction.findById(tx._id).lean();
    expect(reassignedTx.category).toBe('Other');
  });
});
