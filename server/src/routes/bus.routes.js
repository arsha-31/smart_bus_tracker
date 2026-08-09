const express = require('express');
const router = express.Router();
const {
  getBuses,
  getBus,
  createBus,
  updateBus,
  deleteBus,
  getLiveBuses,
} = require('../controllers/busController');
const { protect, authorize } = require('../middleware/auth');

router.get('/live', protect, getLiveBuses);
router.get('/', protect, getBuses);
router.get('/:id', protect, getBus);
router.post('/', protect, authorize('admin'), createBus);
router.put('/:id', protect, authorize('admin'), updateBus);
router.delete('/:id', protect, authorize('admin'), deleteBus);

module.exports = router;
