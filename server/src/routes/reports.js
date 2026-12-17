const express = require('express');
const reportsService = require('../services/reports');
const { requireAuth } = require('../middleware/auth');
const { isValidDateString, todayAsDateString } = require('../domain/readings');

const router = express.Router();

router.use(requireAuth);

// GET /api/reports/daily?date=2026-10-15
// GET /api/reports/month-to-date?date=2026-10-15
// GET /api/reports/monthly?date=2026-10-15
router.get('/:type', async (req, res, next) => {
  try {
    const date = req.query.date || todayAsDateString();
    if (!isValidDateString(date)) {
      return res.status(400).json({
        errors: [{ field: 'date', message: 'Please choose a valid date.' }],
      });
    }
    const result = await reportsService.getReport(req.user.id, req.params.type, date);
    return res.status(result.status).json(result.body);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
