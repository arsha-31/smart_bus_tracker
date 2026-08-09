# 🚌 Smart Bus Tracking System

A real-time GPS bus tracking system built with the **MERN stack** (MongoDB, Express, React, Node.js) and **Socket.IO** for live location broadcasting.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔐 JWT Authentication | Role-based login (Admin / Driver / Student) |
| 🚌 Fleet Management | Add, edit, delete buses with driver & route assignment |
| 🗺️ Route Management | Create routes with geo-tagged stops, polyline on map |
| 📍 Real-time GPS Tracking | Driver shares live location via WebSocket |
| 🗺️ Map Integration | Dark-themed Leaflet map with bus markers & route polyline |
| 📊 Admin Dashboard | Live stats, fleet map, trip scheduling, user management |
| 🧑‍✈️ Driver Dashboard | Start/end trips, live GPS sharing |
| 🎓 Student Dashboard | Track buses, ETA calculation, route stop info |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6 |
| **Backend** | Node.js, Express.js |
| **Real-time** | Socket.IO |
| **Database** | MongoDB + Mongoose |
| **Auth** | JWT + bcryptjs |
| **Maps** | Leaflet + React Leaflet (`leaflet`, `react-leaflet`) |

---

## 📁 Project Structure

```
bus-tracker/
├── client/                  # React frontend (Vite)
│   ├── src/
│   │   ├── components/      # Navbar, MapView, BusInfoCard, etc.
│   │   ├── context/         # AuthContext, SocketContext
│   │   ├── pages/
│   │   │   ├── admin/       # AdminDashboard
│   │   │   ├── driver/      # DriverDashboard
│   │   │   └── student/     # StudentDashboard
│   │   └── services/        # api.js (Axios)
│   └── .env
├── server/                  # Express backend
│   ├── src/
│   │   ├── config/          # db.js
│   │   ├── controllers/     # auth, bus, route, trip, location
│   │   ├── middleware/       # auth.js, errorHandler.js
│   │   ├── models/          # User, Bus, Route, Trip, Location
│   │   ├── routes/          # REST routes
│   │   ├── socket/          # socket.js (Socket.IO handler)
│   │   └── utils/           # generateToken.js
│   ├── seeder.js            # Demo data seeder
│   └── .env
└── docs/                    # Architecture, plan, tech spec
```

---

## ⚙️ Prerequisites

- **Node.js** v18+
- **MongoDB** running locally (or MongoDB Atlas URI)
- (Optional) Browser GPS support for real device driver testing

---

## 🚀 Setup & Run

### 1. Clone / open the project

```bash
cd bus-tracker
```

### 2. Install dependencies

```bash
# Root (concurrent runner)
npm install

# Backend
cd server && npm install

# Frontend
cd ../client && npm install
```

### 3. Configure environment variables

**`server/.env`** (already provided — update if needed):
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/bus-tracker
JWT_SECRET=bus_tracker_super_secret_key_2024
JWT_EXPIRE=7d
NODE_ENV=development
CLIENT_URL=http://localhost:5173
```

**`client/.env`**:
```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

### 4. Seed demo data

```bash
cd server
npm run seed
```

This creates:

| Role | Email | Password |
|---|---|---|
| Admin | admin@bus.com | admin123 |
| Driver | driver@bus.com | driver123 |
| Student | student@bus.com | student123 |

### 5. Run the project

**Option A — Run both with one command (from root):**
```bash
npm run dev
```

**Option B — Run separately:**
```bash
# Terminal 1 — Backend
cd server && npm run dev

# Terminal 2 — Frontend
cd client && npm run dev
```

- **Backend:** http://localhost:5000
- **Frontend:** http://localhost:5173
- **API Health:** http://localhost:5000/api/health

---

## 🔌 API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register user |
| POST | `/api/auth/login` | Public | Login |
| GET | `/api/auth/me` | Private | Get current user |
| GET | `/api/buses` | Private | Get all buses |
| GET | `/api/buses/live` | Private | Get active buses with GPS |
| POST | `/api/buses` | Admin | Create bus |
| PUT | `/api/buses/:id` | Admin | Update / assign bus |
| GET | `/api/routes` | Private | Get all routes |
| POST | `/api/routes` | Admin | Create route with stops |
| GET | `/api/trips` | Private | Get trips |
| POST | `/api/trips` | Admin | Schedule trip |
| PUT | `/api/trips/:id/start` | Driver | Start trip |
| PUT | `/api/trips/:id/end` | Driver/Admin | End trip |
| GET | `/api/locations/live` | Private | Live bus locations |

---

## ⚡ Socket.IO Events

| Event | Direction | Description |
|---|---|---|
| `location:update` | Client → Server | Driver sends GPS coordinates |
| `location:broadcast` | Server → Clients | Broadcasts location to all watchers |
| `trip:start` | Bidirectional | Trip started notification |
| `trip:end` | Bidirectional | Trip ended notification |
| `join:bus` | Client → Server | Driver joins bus room |
| `track:bus` | Client → Server | Student subscribes to bus |

---

## 🎭 Roles & Permissions

| Feature | Admin | Driver | Student |
|---|---|---|---|
| Manage buses/routes/trips | ✅ | ❌ | ❌ |
| Manage users | ✅ | ❌ | ❌ |
| Start / end trip | ❌ | ✅ | ❌ |
| Share live GPS | ❌ | ✅ | ❌ |
| View live map | ✅ | ✅ | ✅ |
| See ETA | ❌ | ❌ | ✅ |

---

## 🚢 Deployment

| Service | Platform |
|---|---|
| Frontend | [Vercel](https://vercel.com) |
| Backend | [Render](https://render.com) |
| Database | [MongoDB Atlas](https://cloud.mongodb.com) |

Update `client/.env` to use your production backend URL before deploying.

---

## 📝 License

MIT
