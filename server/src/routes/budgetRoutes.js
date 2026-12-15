const express = require('express');
const {
  createBudget,
  getBudgets,
  updateBudget,
  deleteBudget,
} = require('../controllers/budgetController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  createBudgetSchema,
  updateBudgetSchema,
} = require('../validators/budgetValidator');

const router = express.Router();

// All budget routes require authentication
router.use(protect);

router
  .route('/')
  .post(validate(createBudgetSchema), createBudget)
  .get(getBudgets);

router
  .route('/:id')
  .put(validate(updateBudgetSchema), updateBudget)
  .delete(deleteBudget);

module.exports = router;
