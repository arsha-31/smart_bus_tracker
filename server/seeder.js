/**
 * Seed Script — Smart Bus Tracking System
 * Run: node seeder.js
 * Clears existing data and inserts demo admin, driver, student, bus, route, and trip.
 */

const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');
const dotenv   = require('dotenv');
dotenv.config({ override: true });

// Models
const User     = require('./src/models/User');
const Bus      = require('./src/models/Bus');
const Route    = require('./src/models/Route');
const Trip     = require('./src/models/Trip');
const Location = require('./src/models/Location');

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB');

    // Clear all collections
    await Promise.all([
      User.deleteMany({}),
      Bus.deleteMany({}),
      Route.deleteMany({}),
      Trip.deleteMany({}),
      Location.deleteMany({}),
    ]);
    console.log('🗑️  Cleared existing data');

    // ── Users ──────────────────────────────────────────────────
    const [admin, driver, student] = await User.create([
      {
        name: 'Admin User',
        email: 'admin@bus.com',
        password: 'admin123',
        role: 'admin',
        phone: '+91-9000000001',
      },
      {
        name: 'Ravi Kumar',
        email: 'driver@bus.com',
        password: 'driver123',
        role: 'driver',
        phone: '+91-9000000002',
      },
      {
        name: 'Arjun Sharma',
        email: 'student@bus.com',
        password: 'student123',
        role: 'student',
        phone: '+91-9000000003',
      },
    ]);
    console.log('👥 Users seeded');

    // ── Route ──────────────────────────────────────────────────
    const route = await Route.create({
      name: 'Campus to City Center',
      description: 'Main campus to central bus stand via highway',
      totalDistance: 12,
      estimatedDuration: 35,
      stops: [
        { name: 'Main Campus Gate',   lat: 28.6139, lng: 77.2090, order: 1 },
        { name: 'Engineering Block',  lat: 28.6155, lng: 77.2110, order: 2 },
        { name: 'City Mall',          lat: 28.6200, lng: 77.2180, order: 3 },
        { name: 'Central Bus Stand',  lat: 28.6250, lng: 77.2250, order: 4 },
      ],
    });
    console.log('🗺️  Route seeded');

    // ── Bus ────────────────────────────────────────────────────
    const bus = await Bus.create({
      busNumber:    'BUS-001',
      plateNumber:  'DL01AB1234',
      capacity:     45,
      model:        'Tata Starbus Ultra',
      driver:       driver._id,
      assignedRoute: route._id,
      status:       'inactive',
    });
    console.log('🚌 Bus seeded');

    // Update driver with assigned bus
    await User.findByIdAndUpdate(driver._id, { assignedBus: bus._id });

    // ── Trip ───────────────────────────────────────────────────
    const trip = await Trip.create({
      bus:    bus._id,
      driver: driver._id,
      route:  route._id,
      status: 'scheduled',
    });
    console.log('🗓️  Trip seeded');

    console.log('\n✅ Seeding complete!\n');
    console.log('── Demo Credentials ──────────────────────────');
    console.log('Admin:   admin@bus.com   / admin123');
    console.log('Driver:  driver@bus.com  / driver123');
    console.log('Student: student@bus.com / student123');
    console.log('──────────────────────────────────────────────\n');

    process.exit(0);
  } catch (err) {
    console.error('❌ Seeding failed:', err.message);
    process.exit(1);
  }
};

seed();
