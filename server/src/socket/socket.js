const jwt = require('jsonwebtoken');
const Bus = require('../models/Bus');
const Location = require('../models/Location');

const initSocket = (io) => {
  // Auth middleware for Socket.IO
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error('Authentication token missing'));
    }
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded;
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const { id: userId, role } = socket.user;
    console.log(`🔌 Socket connected | user: ${userId} | role: ${role} | socketId: ${socket.id}`);

    // Join a room by role
    socket.join(role);

    // Driver: join their own bus room when they start tracking
    socket.on('join:bus', (busId) => {
      socket.join(`bus:${busId}`);
      console.log(`🚌 Socket ${socket.id} joined room bus:${busId}`);
    });

    // Student: subscribe to track a specific bus
    socket.on('track:bus', (busId) => {
      socket.join(`bus:${busId}`);
      console.log(`👁️ Student ${socket.id} tracking bus:${busId}`);
    });

    // Driver sends real-time location
    socket.on('location:update', async (data) => {
      try {
        const { busId, tripId, lat, lng, speed = 0, heading = 0, accuracy = 0 } = data;

        if (!busId || lat == null || lng == null) return;

        // Security: verify this driver is actually assigned to this bus
        const bus = await Bus.findById(busId).select('driver');
        if (!bus) {
          return socket.emit('location:error', { message: 'Bus not found' });
        }
        if (bus.driver?.toString() !== userId) {
          console.warn(`⚠️  Unauthorized location update: user ${userId} tried to update bus ${busId}`);
          return socket.emit('location:error', { message: 'Not authorized to update this bus location' });
        }

        // Persist to DB
        await Location.create({
          bus: busId,
          trip: tripId || null,
          driver: userId,
          lat,
          lng,
          speed,
          heading,
          accuracy,
        });

        // Update bus current location in DB
        await Bus.findByIdAndUpdate(busId, {
          'currentLocation.lat': lat,
          'currentLocation.lng': lng,
          'currentLocation.updatedAt': new Date(),
          status: 'active',
        });

        // Broadcast to all clients tracking this bus + admin room
        const payload = { busId, tripId, lat, lng, speed, heading, timestamp: new Date() };
        socket.to(`bus:${busId}`).emit('location:broadcast', payload);
        io.to('admin').emit('location:broadcast', payload);
        io.to('student').emit('location:broadcast', payload);

      } catch (error) {
        console.error('Socket location:update error:', error.message);
        socket.emit('location:error', { message: 'Failed to save location' });
      }
    });

    // Trip events broadcast
    socket.on('trip:start', (data) => {
      io.emit('trip:start', data);
      console.log(`▶️  Trip started: ${data.tripId}`);
    });

    socket.on('trip:end', (data) => {
      io.emit('trip:end', data);
      console.log(`⏹️  Trip ended: ${data.tripId}`);
    });

    socket.on('disconnect', (reason) => {
      console.log(`❌ Socket disconnected | ${socket.id} | reason: ${reason}`);
    });

    socket.on('error', (err) => {
      console.error('Socket error:', err.message);
    });
  });
};

module.exports = initSocket;
