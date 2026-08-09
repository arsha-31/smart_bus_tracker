const Trip = require('../models/Trip');
const Bus = require('../models/Bus');

// @desc    Get all trips
// @route   GET /api/trips
// @access  Private
const getTrips = async (req, res, next) => {
  try {
    const { status, driverId } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (driverId) filter.driver = driverId;
    // If driver role, only see their own trips
    if (req.user.role === 'driver') filter.driver = req.user._id;

    const trips = await Trip.find(filter)
      .populate('bus', 'busNumber plateNumber currentLocation')
      .populate('driver', 'name phone')
      .populate('route', 'name stops')
      .sort('-createdAt');

    res.json({ success: true, count: trips.length, data: trips });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single trip
// @route   GET /api/trips/:id
// @access  Private
const getTrip = async (req, res, next) => {
  try {
    const trip = await Trip.findById(req.params.id)
      .populate('bus', 'busNumber plateNumber capacity currentLocation')
      .populate('driver', 'name email phone')
      .populate('route', 'name stops totalDistance estimatedDuration');

    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });
    res.json({ success: true, data: trip });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a trip
// @route   POST /api/trips
// @access  Private/Admin
const createTrip = async (req, res, next) => {
  try {
    const trip = await Trip.create(req.body);
    res.status(201).json({ success: true, data: trip });
  } catch (error) {
    next(error);
  }
};

// @desc    Start a trip (Driver)
// @route   PUT /api/trips/:id/start
// @access  Private/Driver
const startTrip = async (req, res, next) => {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

    if (trip.driver.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to start this trip' });
    }
    if (trip.status !== 'scheduled') {
      return res.status(400).json({ success: false, message: `Trip cannot be started. Current status: ${trip.status}` });
    }

    trip.status = 'active';
    trip.startTime = new Date();
    await trip.save();

    // Update bus status
    await Bus.findByIdAndUpdate(trip.bus, { status: 'active' });

    // Emit socket event
    const io = req.app.get('io');
    io.emit('trip:start', { tripId: trip._id, busId: trip.bus });

    res.json({ success: true, data: trip });
  } catch (error) {
    next(error);
  }
};

// @desc    End a trip (Driver)
// @route   PUT /api/trips/:id/end
// @access  Private/Driver
const endTrip = async (req, res, next) => {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

    if (trip.driver.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to end this trip' });
    }
    if (trip.status !== 'active') {
      return res.status(400).json({ success: false, message: 'Trip is not currently active' });
    }

    trip.status = 'completed';
    trip.endTime = new Date();
    await trip.save();

    // Reset bus status
    await Bus.findByIdAndUpdate(trip.bus, {
      status: 'inactive',
      'currentLocation.lat': null,
      'currentLocation.lng': null,
    });

    const io = req.app.get('io');
    io.emit('trip:end', { tripId: trip._id, busId: trip.bus });

    res.json({ success: true, data: trip });
  } catch (error) {
    next(error);
  }
};

// @desc    Get active trip for driver
// @route   GET /api/trips/my-active
// @access  Private/Driver
const getMyActiveTrip = async (req, res, next) => {
  try {
    const trip = await Trip.findOne({ driver: req.user._id, status: 'active' })
      .populate('bus', 'busNumber plateNumber capacity')
      .populate('route', 'name stops');
    res.json({ success: true, data: trip || null });
  } catch (error) {
    next(error);
  }
};

// @desc    Update trip occupancy (Driver)
// @route   PUT /api/trips/:id/occupancy
// @access  Private/Driver
const updateOccupancy = async (req, res, next) => {
  try {
    const { occupancy } = req.body;
    if (!['empty', 'light', 'moderate', 'full'].includes(occupancy)) {
      return res.status(400).json({ success: false, message: 'Invalid occupancy level' });
    }

    const trip = await Trip.findById(req.params.id).populate('bus');
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

    if (trip.driver.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this trip' });
    }

    trip.occupancy = occupancy;
    
    // Dynamically calculate approximate passenger count based on occupancy and bus capacity
    const capacity = trip.bus?.capacity || 45;
    if (occupancy === 'empty') {
      trip.currentPassengers = 0;
    } else if (occupancy === 'light') {
      trip.currentPassengers = Math.max(1, Math.round(capacity * 0.15));
    } else if (occupancy === 'moderate') {
      trip.currentPassengers = Math.round(capacity * 0.5);
    } else if (occupancy === 'full') {
      trip.currentPassengers = capacity;
    }

    await trip.save();

    // Emit socket event to notify clients of updated occupancy and passenger count
    const io = req.app.get('io');
    io.emit('trip:update', { 
      tripId: trip._id, 
      busId: trip.bus?._id || trip.bus, 
      occupancy,
      currentPassengers: trip.currentPassengers
    });

    res.json({ success: true, data: trip });
  } catch (error) {
    next(error);
  }
};

module.exports = { getTrips, getTrip, createTrip, startTrip, endTrip, getMyActiveTrip, updateOccupancy };

