const Bus = require('../models/Bus');

// @desc    Get all buses
// @route   GET /api/buses
// @access  Private
const getBuses = async (req, res, next) => {
  try {
    const buses = await Bus.find()
      .populate('driver', 'name email phone')
      .populate('assignedRoute', 'name stops')
      .sort('-createdAt');
    res.json({ success: true, count: buses.length, data: buses });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single bus
// @route   GET /api/buses/:id
// @access  Private
const getBus = async (req, res, next) => {
  try {
    const bus = await Bus.findById(req.params.id)
      .populate('driver', 'name email phone')
      .populate('assignedRoute', 'name stops totalDistance estimatedDuration');

    if (!bus) return res.status(404).json({ success: false, message: 'Bus not found' });
    res.json({ success: true, data: bus });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a bus
// @route   POST /api/buses
// @access  Private/Admin
const createBus = async (req, res, next) => {
  try {
    const bus = await Bus.create(req.body);
    res.status(201).json({ success: true, data: bus });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a bus
// @route   PUT /api/buses/:id
// @access  Private/Admin
const updateBus = async (req, res, next) => {
  try {
    const bus = await Bus.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    }).populate('driver', 'name email').populate('assignedRoute', 'name');

    if (!bus) return res.status(404).json({ success: false, message: 'Bus not found' });
    res.json({ success: true, data: bus });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a bus
// @route   DELETE /api/buses/:id
// @access  Private/Admin
const deleteBus = async (req, res, next) => {
  try {
    const bus = await Bus.findByIdAndDelete(req.params.id);
    if (!bus) return res.status(404).json({ success: false, message: 'Bus not found' });
    res.json({ success: true, message: 'Bus deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get active buses with live location
// @route   GET /api/buses/live
// @access  Private
const getLiveBuses = async (req, res, next) => {
  try {
    const buses = await Bus.find({ status: 'active' })
      .populate('driver', 'name phone')
      .populate('assignedRoute', 'name stops')
      .select('busNumber plateNumber currentLocation status driver assignedRoute');
    res.json({ success: true, count: buses.length, data: buses });
  } catch (error) {
    next(error);
  }
};

module.exports = { getBuses, getBus, createBus, updateBus, deleteBus, getLiveBuses };
