const User     = require('../models/User');
const Bus      = require('../models/Bus');
const Route    = require('../models/Route');
const Trip     = require('../models/Trip');
const Location = require('../models/Location');

// @desc    Get system-wide stats for admin dashboard
// @route   GET /api/stats
// @access  Private/Admin
const getStats = async (req, res, next) => {
  try {
    const [
      totalBuses,
      activeBuses,
      totalRoutes,
      totalTrips,
      activeTrips,
      completedTrips,
      totalUsers,
      totalDrivers,
      totalStudents,
      recentLocations,
    ] = await Promise.all([
      Bus.countDocuments(),
      Bus.countDocuments({ status: 'active' }),
      Route.countDocuments({ isActive: true }),
      Trip.countDocuments(),
      Trip.countDocuments({ status: 'active' }),
      Trip.countDocuments({ status: 'completed' }),
      User.countDocuments(),
      User.countDocuments({ role: 'driver' }),
      User.countDocuments({ role: 'student' }),
      // How many unique buses sent a location ping in the last 5 minutes
      Location.distinct('bus', {
        createdAt: { $gte: new Date(Date.now() - 5 * 60 * 1000) },
      }),
    ]);

    // Trip status breakdown
    const [
      scheduledTrips,
      activeTripsCount,
      completedTripsCount,
      cancelledTripsCount,
    ] = await Promise.all([
      Trip.countDocuments({ status: 'scheduled' }),
      Trip.countDocuments({ status: 'active' }),
      Trip.countDocuments({ status: 'completed' }),
      Trip.countDocuments({ status: 'cancelled' }),
    ]);

    // Occupancy distribution of active & completed trips
    const occupancyData = await Trip.aggregate([
      { $match: { occupancy: { $ne: null } } },
      { $group: { _id: '$occupancy', count: { $sum: 1 } } }
    ]);

    const occupancyMap = { empty: 0, light: 0, moderate: 0, full: 0 };
    occupancyData.forEach(item => {
      if (item._id in occupancyMap) {
        occupancyMap[item._id] = item.count;
      }
    });

    res.json({
      success: true,
      data: {
        buses:    { total: totalBuses,   active: activeBuses },
        routes:   { total: totalRoutes },
        trips:    { 
          total: totalTrips, 
          active: activeTrips, 
          completed: completedTrips,
          breakdown: {
            scheduled: scheduledTrips,
            active: activeTripsCount,
            completed: completedTripsCount,
            cancelled: cancelledTripsCount,
          }
        },
        users:    { total: totalUsers,   drivers: totalDrivers, students: totalStudents },
        live:     { broadcastingBuses: recentLocations.length },
        occupancy: occupancyMap,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getStats };
