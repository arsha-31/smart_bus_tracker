import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { tripAPI } from '../../services/api';
import Navbar from '../../components/Navbar';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import {
  FiPlay, FiSquare, FiNavigation, FiClock, FiAlertCircle,
  FiTruck, FiMap, FiActivity, FiWifi, FiWifiOff
} from 'react-icons/fi';

const DriverDashboard = () => {
  const { user }                                    = useAuth();
  const { connected, emitLocation, joinBusRoom }    = useSocket();

  const [activeTrip,  setActiveTrip]  = useState(null);
  const [trips,       setTrips]       = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [tracking,    setTracking]    = useState(false);
  const [currentPos,  setCurrentPos]  = useState(null);
  const [posError,    setPosError]    = useState(null);
  const [elapsed,     setElapsed]     = useState(0);

  const watchRef  = useRef(null);
  const timerRef  = useRef(null);

  /* ─── Fetch driver's trips ─── */
  const fetchTrips = useCallback(async () => {
    try {
      const [activeRes, allRes] = await Promise.all([
        tripAPI.getMyActive(),
        tripAPI.getAll({ status: 'scheduled' }),
      ]);
      setActiveTrip(activeRes.data.data || null);
      setTrips((allRes.data.data || []).filter(t => t.driver?._id === user._id || t.driver === user._id));
    } catch { toast.error('Failed to load trips'); }
    finally  { setLoading(false); }
  }, [user._id]);

  useEffect(() => { fetchTrips(); }, [fetchTrips]);

  /* ─── Elapsed timer ─── */
  useEffect(() => {
    if (tracking && activeTrip?.startTime) {
      timerRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - new Date(activeTrip.startTime)) / 1000));
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [tracking, activeTrip]);

  const formatElapsed = (s) => `${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor((s%3600)/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;

  /* ─── Start Trip ─── */
  const handleStartTrip = async (tripId) => {
    try {
      const res = await tripAPI.startTrip(tripId);
      setActiveTrip(res.data.data);
      toast.success('Trip started! Sharing location...');
      joinBusRoom(res.data.data.bus?._id || res.data.data.bus);
      startGPS(res.data.data);
    } catch (err) { toast.error(err?.message || 'Could not start trip'); }
  };

  /* ─── End Trip ─── */
  const handleEndTrip = async () => {
    if (!activeTrip) return;
    if (!window.confirm('End this trip?')) return;
    try {
      stopGPS();
      await tripAPI.endTrip(activeTrip._id);
      setActiveTrip(null);
      setTracking(false);
      setElapsed(0);
      toast.success('Trip ended successfully');
      fetchTrips();
    } catch (err) { toast.error(err?.message || 'Could not end trip'); }
  };

  /* ─── Update Occupancy ─── */
  const handleUpdateOccupancy = async (occupancy) => {
    if (!activeTrip) return;
    try {
      await tripAPI.updateOccupancy(activeTrip._id, occupancy);
      setActiveTrip(prev => ({ ...prev, occupancy }));
      toast.success(`Occupancy updated: ${occupancy.toUpperCase()}`);
    } catch (err) {
      toast.error(err?.message || 'Could not update occupancy');
    }
  };

  /* ─── GPS ─── */
  const startGPS = (trip) => {
    if (!navigator.geolocation) {
      setPosError('Geolocation is not supported by your browser');
      return;
    }
    setTracking(true);
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude: lat, longitude: lng, speed, heading, accuracy } = pos.coords;
        setCurrentPos({ lat, lng, speed: speed ? Math.round(speed * 3.6) : 0, heading, accuracy });
        setPosError(null);
        emitLocation({
          busId: trip.bus?._id || trip.bus,
          tripId: trip._id,
          lat, lng,
          speed: speed ? Math.round(speed * 3.6) : 0,
          heading,
          accuracy,
        });
      },
      (err) => setPosError(err.message),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );
  };

  const stopGPS = () => {
    if (watchRef.current != null) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
    }
    setTracking(false);
  };

  useEffect(() => () => { stopGPS(); clearInterval(timerRef.current); }, []);

  if (loading) return <><Navbar /><div className="flex-1 flex items-center justify-center h-[60vh]"><LoadingSpinner text="Loading trips..." /></div></>;

  return (
    <div className="min-h-screen bg-dark-900 flex flex-col">
      <Navbar />
      <main className="page-container flex-1">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Driver Dashboard</h1>
            <p className="text-gray-400 text-sm mt-0.5">Hello, <span className="text-primary-400">{user?.name}</span></p>
          </div>
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs border ${connected ? 'bg-emerald-900/30 border-emerald-500/30 text-emerald-400' : 'bg-red-900/30 border-red-500/30 text-red-400'}`}>
            {connected ? <FiWifi /> : <FiWifiOff />}
            {connected ? 'Connected' : 'Offline'}
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* ─── Active Trip Panel ─── */}
          <div className="space-y-4">
            {activeTrip ? (
              <div className="glass-card p-6 border-emerald-500/20 animate-fade-in">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 live-dot" />
                    <span className="text-emerald-400 font-semibold text-sm">TRIP ACTIVE</span>
                  </div>
                  <span className="text-white font-mono text-lg">{formatElapsed(elapsed)}</span>
                </div>

                {/* Trip info */}
                <div className="space-y-3 mb-6">
                  <div className="flex items-center gap-3 text-sm">
                    <FiTruck className="text-primary-400 flex-shrink-0" />
                    <span className="text-gray-300">Bus: <span className="text-white font-medium">{activeTrip.bus?.busNumber || '—'}</span></span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <FiMap className="text-amber-400 flex-shrink-0" />
                    <span className="text-gray-300">Route: <span className="text-white font-medium">{activeTrip.route?.name || '—'}</span></span>
                  </div>
                  {activeTrip.startTime && (
                    <div className="flex items-center gap-3 text-sm">
                      <FiClock className="text-purple-400 flex-shrink-0" />
                      <span className="text-gray-300">Started: <span className="text-white">{new Date(activeTrip.startTime).toLocaleTimeString()}</span></span>
                    </div>
                  )}
                </div>

                {/* GPS status */}
                {tracking && currentPos && (
                  <div className="glass-card p-4 mb-5 border-emerald-500/20">
                    <div className="flex items-center gap-2 mb-3">
                      <FiNavigation className="text-emerald-400" />
                      <span className="text-sm font-medium text-white">Live GPS</span>
                      <span className="text-xs text-emerald-400 ml-auto">Sharing</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs text-gray-400">
                      <div><span className="text-gray-500">Latitude</span><br/><span className="text-white font-mono">{currentPos.lat?.toFixed(6)}</span></div>
                      <div><span className="text-gray-500">Longitude</span><br/><span className="text-white font-mono">{currentPos.lng?.toFixed(6)}</span></div>
                      <div><span className="text-gray-500">Speed</span><br/><span className="text-white">{currentPos.speed ?? 0} km/h</span></div>
                      <div><span className="text-gray-500">Accuracy</span><br/><span className="text-white">±{Math.round(currentPos.accuracy ?? 0)}m</span></div>
                    </div>
                  </div>
                )}

                {posError && (
                  <div className="flex items-center gap-2 text-red-400 text-xs bg-red-900/20 border border-red-500/30 rounded-xl p-3 mb-4">
                    <FiAlertCircle /> {posError}
                  </div>
                )}

                {/* Bus Load Status */}
                <div className="mb-6 pt-4 border-t border-white/5">
                  <label className="block text-sm text-gray-300 font-medium mb-3">🚌 Bus Load Status</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { value: 'empty', label: 'Empty', color: 'bg-emerald-600/30 border-emerald-500/30 text-emerald-400', activeColor: 'bg-emerald-600 border-emerald-400 text-white' },
                      { value: 'light', label: 'Light', color: 'bg-blue-600/30 border-blue-500/30 text-blue-400', activeColor: 'bg-blue-600 border-blue-400 text-white' },
                      { value: 'moderate', label: 'Mod.', color: 'bg-amber-600/30 border-amber-500/30 text-amber-400', activeColor: 'bg-amber-600 border-amber-400 text-white' },
                      { value: 'full', label: 'Full', color: 'bg-red-600/30 border-red-500/30 text-red-400', activeColor: 'bg-red-600 border-red-400 text-white' }
                    ].map((opt) => {
                      const isActive = (activeTrip.occupancy || 'empty') === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleUpdateOccupancy(opt.value)}
                          className={`py-2 px-1 rounded-xl text-xs font-semibold border transition-all duration-200 ${
                            isActive ? opt.activeColor + ' shadow-glow' : opt.color + ' hover:bg-white/5'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button onClick={handleEndTrip} className="btn-danger w-full flex items-center justify-center gap-2">
                  <FiSquare /> End Trip
                </button>
              </div>
            ) : (
              <div className="glass-card p-6 text-center">
                <div className="text-4xl mb-3">🚌</div>
                <p className="text-white font-semibold">No active trip</p>
                <p className="text-gray-500 text-sm mt-1">Start a scheduled trip below to begin sharing location</p>
              </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="stat-card text-center">
                <FiActivity className="mx-auto mb-2 text-emerald-400" />
                <p className="text-2xl font-bold text-white">{tracking ? 'ON' : 'OFF'}</p>
                <p className="text-gray-500 text-xs">GPS Tracking</p>
              </div>
              <div className="stat-card text-center">
                <FiTruck className="mx-auto mb-2 text-primary-400" />
                <p className="text-2xl font-bold text-white">{trips.length}</p>
                <p className="text-gray-500 text-xs">Scheduled Trips</p>
              </div>
            </div>
          </div>

          {/* ─── Scheduled Trips ─── */}
          <div>
            <h2 className="font-semibold text-white mb-3 flex items-center gap-2">
              <FiClock className="text-primary-400" /> Scheduled Trips
            </h2>
            <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
              {trips.length === 0 ? (
                <div className="glass-card p-8 text-center">
                  <FiAlertCircle className="mx-auto mb-2 text-2xl text-gray-600" />
                  <p className="text-gray-500 text-sm">No trips assigned to you</p>
                </div>
              ) : trips.map(t => (
                <div key={t._id} className="glass-card p-4 hover:border-primary-500/30 transition-all">
                  <div className="flex items-center justify-between mb-2">
                    <span className={t.status==='active'?'badge-active':t.status==='scheduled'?'badge-warning':'badge-inactive'}>{t.status}</span>
                    <span className="text-gray-500 text-xs">{new Date(t.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="flex gap-3 text-sm text-gray-400 mb-3">
                    <span>🚌 {t.bus?.busNumber || '—'}</span>
                    <span>🛣 {t.route?.name || '—'}</span>
                  </div>
                  {t.status === 'scheduled' && !activeTrip && (
                    <button onClick={() => handleStartTrip(t._id)} className="btn-success w-full flex items-center justify-center gap-2 text-sm py-2">
                      <FiPlay /> Start Trip
                    </button>
                  )}
                  {t.status === 'scheduled' && activeTrip && (
                    <p className="text-center text-gray-600 text-xs">End current trip first</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default DriverDashboard;
