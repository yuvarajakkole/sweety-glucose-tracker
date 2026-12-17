const express = require('express');
const readingsService = require('../services/readings');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { page, limit } = req.query;
    const result = await readingsService.listReadings(req.user.id, { page, limit });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const result = await readingsService.createReading(req.user.id, req.body || {});
    res.status(result.status).json(result.body);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const result = await readingsService.updateReading(req.user.id, req.params.id, req.body || {});
    res.status(result.status).json(result.body);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const result = await readingsService.deleteReading(req.user.id, req.params.id);
    res.status(result.status).json(result.body);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
