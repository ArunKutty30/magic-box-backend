const express = require('express');
const router = express.Router();
const {
  getActiveCycle,
  getAllCycles,
  createCycle,
  getCycleStats,
} = require('../controllers/cycleController');

// Get active reward cycle
router.get('/active', getActiveCycle);

// Get all cycles
router.get('/', getAllCycles);

// Create new cycle (admin)
router.post('/', createCycle);

// Get cycle statistics
router.get('/:cycleId/stats', getCycleStats);

module.exports = router;
