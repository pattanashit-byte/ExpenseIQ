const express = require('express');
const {
  getDashboardSummary,
  getRecentTransactions,
} = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/summary', getDashboardSummary);
router.get('/recent-transactions', getRecentTransactions);

module.exports = router;
