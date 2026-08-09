const express = require('express');
const router = express.Router();
const {
  saveLocation,
  getBusLocationHistory,
  getLiveLocations,
} = require('../controllers/locationController');
const { protect, authorize } = require('../middleware/auth');

router.get('/live', protect, getLiveLocations);
router.post('/', protect, authorize('driver'), saveLocation);
router.get('/:busId', protect, getBusLocationHistory);

module.exports = router;
