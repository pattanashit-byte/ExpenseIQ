import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  formatCurrency,
  formatDateInput,
} from './formatters.js';

test('includes all required default expense and income categories', () => {
  assert.equal(EXPENSE_CATEGORIES.length, 10);
  assert.ok(EXPENSE_CATEGORIES.includes('Food'));
  assert.ok(EXPENSE_CATEGORIES.includes('Rent'));
  assert.equal(INCOME_CATEGORIES.length, 6);
  assert.ok(INCOME_CATEGORIES.includes('Salary'));
});

test('formats INR currency amounts cleanly', () => {
  const formatted = formatCurrency(85000);
  assert.ok(formatted.includes('85,000'));
  assert.ok(formatted.includes('₹'));
});

test('formats ISO dates for HTML date inputs', () => {
  assert.equal(formatDateInput('2026-12-15T10:30:00.000Z'), '2026-12-15');
});
