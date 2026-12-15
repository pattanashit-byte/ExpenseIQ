const express = require('express');
const {
  getMonthlyReport,
  getYearlyReport,
  exportReportCsv,
} = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/monthly', getMonthlyReport);
router.get('/yearly', getYearlyReport);
router.get('/export', exportReportCsv);

module.exports = router;
