import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import toast from 'react-hot-toast';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const socketRef    = useRef(null);
  const reconnectRef = useRef(0);
  const [connected,    setConnected]    = useState(false);
  const [busLocations, setBusLocations] = useState({});
  const [activeTrips,  setActiveTrips]  = useState({});
  const [tripOccupancies, setTripOccupancies] = useState({});
  const [tripPassengers,  setTripPassengers]  = useState({});

  // Stable primitives — changing these is the only valid reason to recreate the socket
  const userId = user?._id;
  const token  = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

  useEffect(() => {
    if (!userId || !token) return;

    const socket = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000', {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      reconnectRef.current = 0;
      console.log('🔌 Socket connected:', socket.id);
    });

    socket.on('disconnect', (reason) => {
      setConnected(false);
      console.log('❌ Socket disconnected:', reason);
    });

    socket.on('connect_error', (err) => {
      console.error('Socket connect error:', err.message);
      setConnected(false);
      reconnectRef.current += 1;
      if (reconnectRef.current === 2) {
        toast.error('Real-time connection lost. Retrying…', { id: 'socket-error' });
      }
    });

    // Real-time location broadcast
    socket.on('location:broadcast', (data) => {
      setBusLocations((prev) => ({
        ...prev,
        [data.busId]: {
          lat:       data.lat,
          lng:       data.lng,
          speed:     data.speed,
          heading:   data.heading,
          timestamp: data.timestamp,
          tripId:    data.tripId,
        },
      }));
    });

    // Trip occupancy updates
    socket.on('trip:update', (data) => {
      setTripOccupancies((prev) => ({
        ...prev,
        [data.busId]: data.occupancy,
      }));
      if (data.currentPassengers !== undefined) {
        setTripPassengers((prev) => ({
          ...prev,
          [data.busId]: data.currentPassengers,
        }));
      }
    });

    // Trip lifecycle events
    socket.on('trip:start', (data) => {
      setActiveTrips((prev) => ({
        ...prev,
        [data.tripId]: { busId: data.busId, status: 'active' },
      }));
    });

    socket.on('trip:end', (data) => {
      setActiveTrips((prev) => {
        const updated = { ...prev };
        delete updated[data.tripId];
        return updated;
      });
      setBusLocations((prev) => {
        const updated = { ...prev };
        delete updated[data.busId];
        return updated;
      });
      setTripOccupancies((prev) => {
        const updated = { ...prev };
        delete updated[data.busId];
        return updated;
      });
      setTripPassengers((prev) => {
        const updated = { ...prev };
        delete updated[data.busId];
        return updated;
      });
    });

    // Server-side location persistence error (driver sees toast)
    socket.on('location:error', (data) => {
      console.warn('📍 Location save error:', data.message);
      toast.error(`GPS error: ${data.message}`, { id: 'loc-error', duration: 3000 });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [userId, token]); // ← stable primitives only

  /** Driver → server: emit GPS coordinates */
  const emitLocation = useCallback((data) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('location:update', data);
    }
  }, []);

  /** Student subscribes to a bus room */
  const trackBus = useCallback((busId) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('track:bus', busId);
    }
  }, []);

  /** Driver joins their bus room */
  const joinBusRoom = useCallback((busId) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('join:bus', busId);
    }
  }, []);

  /** Count of buses currently broadcasting a live position */
  const liveCount = Object.keys(busLocations).length;

  return (
    <SocketContext.Provider value={{
      socket: socketRef.current,
      connected,
      busLocations,
      activeTrips,
      tripOccupancies,
      tripPassengers,
      liveCount,
      emitLocation,
      trackBus,
      joinBusRoom,
    }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
};

export default SocketContext;
