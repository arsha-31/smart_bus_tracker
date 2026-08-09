const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const dotenv = require('dotenv');
const rateLimit = require('express-rate-limit');
const connectDB = require('./src/config/db');
const errorHandler = require('./src/middleware/errorHandler');
const initSocket = require('./src/socket/socket');

// Load env vars
dotenv.config({ override: true });

// Connect to MongoDB
connectDB();

const app = express();
const server = http.createServer(app);

// Build allowed origins list from env (supports comma-separated URLs)
const allowedOrigins = [
  ...(process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',').map(u => u.trim()) : []),
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
];

// Socket.IO setup
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Initialize Socket.IO events
initSocket(io);

// Make io accessible in routes/controllers
app.set('io', io);

// Middleware
app.use(cors({
  origin: allowedOrigins,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Bus Tracker API is running' });
});

// ── Rate limiters ──────────────────────────────────────────────────────────
// Login: max 10 attempts per 15 min per IP (brute-force protection)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Please try again in 15 minutes.' },
});

// Register: max 5 accounts per hour per IP (spam protection)
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many registration attempts. Please try again in 1 hour.' },
});

// Routes
app.use('/api/auth/login',    loginLimiter);
app.use('/api/auth/register', registerLimiter);
app.use('/api/auth',      require('./src/routes/auth.routes'));
app.use('/api/buses',     require('./src/routes/bus.routes'));
app.use('/api/routes',    require('./src/routes/route.routes'));
app.use('/api/trips',     require('./src/routes/trip.routes'));
app.use('/api/locations', require('./src/routes/location.routes'));
app.use('/api/stats',     require('./src/routes/stats.routes'));

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Global error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚌 Bus Tracker Server running on port ${PORT}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Allowed origins: ${allowedOrigins.join(', ')}`);
  console.log(`🔗 API: http://localhost:${PORT}/api\n`);
});

module.exports = { app, server, io };
