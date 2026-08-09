const express = require('express');
const router = express.Router();
const {
  getTrips,
  getTrip,
  createTrip,
  startTrip,
  endTrip,
  getMyActiveTrip,
  updateOccupancy,
} = require('../controllers/tripController');
const { protect, authorize } = require('../middleware/auth');

router.get('/my-active', protect, authorize('driver'), getMyActiveTrip);
router.get('/', protect, getTrips);
router.get('/:id', protect, getTrip);
router.post('/', protect, authorize('admin'), createTrip);
router.put('/:id/start', protect, authorize('driver'), startTrip);
router.put('/:id/end', protect, authorize('driver', 'admin'), endTrip);
router.put('/:id/occupancy', protect, authorize('driver'), updateOccupancy);

module.exports = router;
