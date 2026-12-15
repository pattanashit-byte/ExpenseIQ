const express = require('express');
const {
  createTransaction,
  getTransactions,
  getTransactionById,
  updateTransaction,
  deleteTransaction,
} = require('../controllers/transactionController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  createTransactionSchema,
  updateTransactionSchema,
} = require('../validators/transactionValidator');

const router = express.Router();

// All transaction routes require authentication
router.use(protect);

router
  .route('/')
  .post(validate(createTransactionSchema), createTransaction)
  .get(getTransactions);

router
  .route('/:id')
  .get(getTransactionById)
  .put(validate(updateTransactionSchema), updateTransaction)
  .delete(deleteTransaction);

module.exports = router;
