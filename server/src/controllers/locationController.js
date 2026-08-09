const Location = require('../models/Location');
const Bus = require('../models/Bus');

// @desc    Save a location update (called by driver via REST fallback)
// @route   POST /api/locations
// @access  Private/Driver
const saveLocation = async (req, res, next) => {
  try {
    const { busId, tripId, lat, lng, speed, heading, accuracy } = req.body;

    // Security: verify this driver is actually assigned to this bus
    const bus = await Bus.findById(busId).select('driver');
    if (!bus) {
      return res.status(404).json({ success: false, message: 'Bus not found' });
    }
    if (bus.driver?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this bus location' });
    }

    // Persist location snapshot
    const location = await Location.create({
      bus: busId,
      trip: tripId || null,
      driver: req.user._id,
      lat,
      lng,
      speed: speed || 0,
      heading: heading || 0,
      accuracy: accuracy || 0,
    });

    // Update bus current location
    await Bus.findByIdAndUpdate(busId, {
      'currentLocation.lat': lat,
      'currentLocation.lng': lng,
      'currentLocation.updatedAt': new Date(),
    });

    // Broadcast via Socket.IO
    const io = req.app.get('io');
    io.emit('location:broadcast', {
      busId,
      tripId,
      lat,
      lng,
      speed,
      heading,
      timestamp: location.createdAt,
    });

    res.status(201).json({ success: true, data: location });
  } catch (error) {
    next(error);
  }
};

// @desc    Get location history for a bus
// @route   GET /api/locations/:busId
// @access  Private
const getBusLocationHistory = async (req, res, next) => {
  try {
    const { limit = 50 } = req.query;
    const locations = await Location.find({ bus: req.params.busId })
      .sort('-createdAt')
      .limit(Number(limit));
    res.json({ success: true, count: locations.length, data: locations });
  } catch (error) {
    next(error);
  }
};

// @desc    Get last known location for all active buses
// @route   GET /api/locations/live
// @access  Private
const getLiveLocations = async (req, res, next) => {
  try {
    const buses = await Bus.find({ status: 'active' })
      .populate('driver', 'name')
      .populate('assignedRoute', 'name')
      .select('busNumber plateNumber currentLocation driver assignedRoute status');
    res.json({ success: true, data: buses });
  } catch (error) {
    next(error);
  }
};

module.exports = { saveLocation, getBusLocationHistory, getLiveLocations };
