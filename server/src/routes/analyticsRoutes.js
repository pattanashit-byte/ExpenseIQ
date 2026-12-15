const express = require('express');
const {
  getAnalyticsOverview,
  getMonthlyAnalytics,
  getCategoryAnalytics,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/overview', getAnalyticsOverview);
router.get('/monthly', getMonthlyAnalytics);
router.get('/categories', getCategoryAnalytics);

module.exports = router;
