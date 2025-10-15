const express = require('express');
const {
  getDashboardAnalytics,
  getEfficiencyReport,
  getFinancialReport,
  exportAnalytics
} = require('../controllers/analyticsController');
const { protect, isAdminOrAuthority } = require('../middleware/auth');

const router = express.Router();

// All analytics routes require admin or authority access
router.use(protect);
router.use(isAdminOrAuthority);

router.get('/dashboard', getDashboardAnalytics);
router.get('/efficiency', getEfficiencyReport);
router.get('/financial', getFinancialReport);
router.get('/export', exportAnalytics);

module.exports = router;
