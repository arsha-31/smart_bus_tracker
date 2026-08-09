import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { busAPI, routeAPI, tripAPI } from '../../services/api';
import MapView from '../../components/MapView';
import BusInfoCard from '../../components/BusInfoCard';
import Navbar from '../../components/Navbar';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import { FiSearch, FiRefreshCw, FiClock, FiAlertCircle, FiMapPin, FiTruck } from 'react-icons/fi';

/* ── ETA helper ──────────────────────────────────────────────────────────── */
const calcETA = (busPos, stopPos, speedKmh = 30) => {
  if (!busPos || !stopPos || speedKmh <= 0) return null;
  const R = 6371;
  const dLat = ((stopPos.lat - busPos.lat) * Math.PI) / 180;
  const dLng = ((stopPos.lng - busPos.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((busPos.lat * Math.PI) / 180) *
      Math.cos((stopPos.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const mins = Math.round((dist / speedKmh) * 60);
  return mins;
};

const calcDistance = (pos1, pos2) => {
  if (!pos1 || !pos2) return null;
  const R = 6371;
  const dLat = ((pos2.lat - pos1.lat) * Math.PI) / 180;
  const dLng = ((pos2.lng - pos1.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((pos1.lat * Math.PI) / 180) *
      Math.cos((pos2.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return dist;
};

const occupancyColors = {
  empty:    'text-emerald-400 border-emerald-500/20 bg-emerald-950/30',
  light:    'text-blue-400 border-blue-500/20 bg-blue-950/30',
  moderate: 'text-amber-400 border-amber-500/20 bg-amber-950/30',
  full:     'text-red-400 border-red-500/20 bg-red-950/30',
};

const StudentDashboard = () => {
  const { user }                                              = useAuth();
  const { busLocations, trackBus, connected, tripOccupancies, tripPassengers } = useSocket();

  const [buses,    setBuses]    = useState([]);
  const [routes,   setRoutes]   = useState([]);
  const [trips,    setTrips]    = useState([]);
  const [selBus,   setSelBus]   = useState(null);
  const [selRoute, setSelRoute] = useState(null);
  const [search,   setSearch]   = useState('');
  const [loading,  setLoading]  = useState(true);
  const [alertStop,     setAlertStop]     = useState(null);
  const [notifiedTrips, setNotifiedTrips] = useState(new Set());

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [b, r, t] = await Promise.all([
        busAPI.getLive(), routeAPI.getAll(), tripAPI.getAll({ status: 'active' }),
      ]);
      setBuses(b.data.data || []);
      setRoutes(r.data.data || []);
      setTrips(t.data.data || []);
    } catch { toast.error('Failed to load tracking data'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* Subscribe to all active bus rooms on mount */
  useEffect(() => {
    buses.forEach(b => trackBus(b._id));
  }, [buses, trackBus]);

  /* Merge socket live locations into bus list */
  const liveBuses = buses.map(b => {
    const live = busLocations[b._id];
    return {
      ...b,
      busId: b._id,
      lat:   live?.lat  ?? b.currentLocation?.lat,
      lng:   live?.lng  ?? b.currentLocation?.lng,
      speed: live?.speed,
      driverName:  b.driver?.name,
      routeName:   b.assignedRoute?.name,
      timestamp:   live?.timestamp,
    };
  });

  const filtered = liveBuses.filter(b =>
    !search || b.busNumber?.toLowerCase().includes(search.toLowerCase()) ||
               b.driver?.name?.toLowerCase().includes(search.toLowerCase())
  );

  /* Selected bus data */
  const selBusLive    = selBus ? busLocations[selBus._id] : null;
  const selBusTrip    = selBus ? trips.find(t => t.bus?._id === selBus._id || t.bus === selBus._id) : null;
  const selBusRoute   = selBus ? routes.find(r => r._id === selBus.assignedRoute?._id || r._id === selBus.assignedRoute) : null;
  const liveOccupancy = (selBus && tripOccupancies[selBus._id]) || selBusTrip?.occupancy || 'empty';
  const livePassengers = (selBus && tripPassengers[selBus._id] !== undefined) ? tripPassengers[selBus._id] : selBusTrip?.currentPassengers || 0;

  /* ETA to next stop */
  const nextStop = selBusRoute?.stops?.sort((a,b)=>a.order-b.order)[0];
  const etaMins  = selBusLive && nextStop
    ? calcETA({ lat: selBusLive.lat, lng: selBusLive.lng }, { lat: nextStop.lat, lng: nextStop.lng }, selBusLive.speed || 30)
    : null;

  /* ─── Sound Notification ─── */
  const playAlertSound = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
      
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.3);
      
      setTimeout(() => {
        const osc2 = audioCtx.createOscillator();
        const gain2 = audioCtx.createGain();
        osc2.connect(gain2);
        gain2.connect(audioCtx.destination);
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1046.5, audioCtx.currentTime);
        gain2.gain.setValueAtTime(0.3, audioCtx.currentTime);
        osc2.start();
        osc2.stop(audioCtx.currentTime + 0.4);
      }, 150);
    } catch (err) {
      console.warn('AudioContext failed:', err);
    }
  };

  /* ─── Proximity Alert listener ─── */
  useEffect(() => {
    if (!selBusLive || !alertStop || !selBusTrip) return;
    
    const dist = calcDistance(
      { lat: selBusLive.lat, lng: selBusLive.lng },
      { lat: alertStop.lat, lng: alertStop.lng }
    );
    
    if (dist !== null && dist < 0.5) { // < 500 meters
      const tripId = selBusTrip._id;
      if (!notifiedTrips.has(tripId)) {
        playAlertSound();
        toast(`🚌 Bus ${selBus.busNumber} is approaching ${alertStop.name}! (${Math.round(dist * 1000)}m away)`, {
          icon: '🔔',
          duration: 10000,
          position: 'top-center',
          style: {
            background: '#141c35',
            color: '#fbbf24',
            border: '2px solid #fbbf24',
            fontWeight: 'bold',
            borderRadius: '12px',
            padding: '12px 18px',
          }
        });
        setNotifiedTrips(prev => {
          const next = new Set(prev);
          next.add(tripId);
          return next;
        });
      }
    }
  }, [selBusLive, alertStop, selBusTrip, notifiedTrips, selBus]);

  if (loading) return <><Navbar /><div className="h-[60vh] flex items-center justify-center"><LoadingSpinner text="Loading live data..." /></div></>;

  return (
    <div className="min-h-screen bg-dark-900 flex flex-col">
      <Navbar />
      <main className="page-container flex-1">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Track Your Bus</h1>
            <p className="text-gray-400 text-sm mt-0.5">Hello, <span className="text-primary-400">{user?.name}</span></p>
          </div>
          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border ${connected ? 'bg-emerald-900/30 border-emerald-500/30 text-emerald-400' : 'bg-red-900/30 border-red-500/30 text-red-400'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-400 live-dot' : 'bg-red-400'}`} />
              {connected ? 'Live' : 'Offline'}
            </div>
            <button onClick={fetchData} className="btn-secondary flex items-center gap-1.5 text-sm py-2">
              <FiRefreshCw size={13} /> Refresh
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* ─── Left: Bus List ─── */}
          <div className="space-y-4">
            {/* Search */}
            <div className="relative">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                className="input-field pl-10"
                placeholder="Search bus or driver..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <div className="text-xs text-gray-500 font-medium uppercase tracking-wide">
              {filtered.length} bus{filtered.length !== 1 ? 'es' : ''} live
            </div>

            <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
              {filtered.length === 0 ? (
                <div className="glass-card p-8 text-center">
                  <FiTruck className="mx-auto mb-2 text-2xl text-gray-600" />
                  <p className="text-gray-500 text-sm">No active buses found</p>
                  <p className="text-gray-600 text-xs mt-1">Buses will appear when drivers start their trips</p>
                </div>
              ) : filtered.map(b => (
                <BusInfoCard
                  key={b._id}
                  bus={b}
                  location={busLocations[b._id] || b.currentLocation}
                  trip={trips.find(t => t.bus?._id === b._id)}
                  isSelected={selBus?._id === b._id}
                  onClick={() => {
                    setSelBus(b);
                    setSelRoute(routes.find(r => r._id === b.assignedRoute?._id || r._id === b.assignedRoute) || null);
                  }}
                />
              ))}
            </div>
          </div>

          {/* ─── Right: Map + Info ─── */}
          <div className="lg:col-span-2 space-y-4">
            {/* Map */}
            <div className="h-[420px]">
              <MapView
                buses={filtered}
                route={selRoute}
                height="420px"
                zoom={selBus ? 15 : 12}
                center={
                  selBusLive
                    ? { lat: selBusLive.lat, lng: selBusLive.lng }
                    : filtered[0]?.lat != null
                    ? { lat: filtered[0].lat, lng: filtered[0].lng }
                    : undefined
                }
                onBusClick={(b) => {
                  setSelBus(b);
                  setSelRoute(routes.find(r => r._id === b.assignedRoute?._id || r._id === b.assignedRoute) || null);
                }}
              />
            </div>

            {/* Selected bus details */}
            {selBus ? (
              <div className="glass-card p-5 animate-fade-in">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary-600 to-indigo-600 flex items-center justify-center">
                      <FiTruck className="text-white" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-white">{selBus.busNumber}</p>
                        <span className={`text-[9px] px-2 py-0.5 rounded-full border font-semibold uppercase tracking-wider ${occupancyColors[liveOccupancy] || occupancyColors.empty}`}>
                          {liveOccupancy}
                        </span>
                      </div>
                      <p className="text-gray-500 text-xs">{selBus.plateNumber}</p>
                    </div>
                  </div>
                  {etaMins !== null && (
                    <div className="text-right">
                      <p className="text-2xl font-bold text-primary-400">{etaMins} <span className="text-sm text-gray-500 font-normal">min</span></p>
                      <p className="text-xs text-gray-500">ETA to next stop</p>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label:'Driver',     val: selBus.driver?.name || '—',           icon:'👤' },
                    { label:'Route',      val: selBus.assignedRoute?.name || '—',     icon:'🛣' },
                    { label:'Speed',      val: selBusLive?.speed != null ? `${selBusLive.speed} km/h` : '—', icon:'⚡' },
                    { label:'Capacity',   val: `${selBus.capacity} seats`,            icon:'🪑' },
                  ].map(({ label, val, icon }) => (
                    <div key={label} className="bg-white/5 rounded-xl p-3">
                      <p className="text-gray-500 text-xs mb-1">{icon} {label}</p>
                      <p className="text-white text-sm font-medium truncate">{val}</p>
                    </div>
                  ))}
                </div>

                {/* Route stops */}
                {selBusRoute?.stops?.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-white/5">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-xs text-gray-400 uppercase tracking-wide flex items-center gap-1">
                        <FiMapPin className="text-amber-400" /> Route Stops
                      </p>
                      <p className="text-[10px] text-gray-500 italic">
                        💡 Click a stop to toggle proximity alert
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selBusRoute.stops.sort((a,b)=>a.order-b.order).map(s => {
                        const isAlertTarget = alertStop?._id === s._id;
                        return (
                          <button
                            key={s._id}
                            type="button"
                            onClick={() => setAlertStop(isAlertTarget ? null : s)}
                            className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs transition-all duration-200 cursor-pointer
                              ${isAlertTarget 
                                ? 'bg-amber-600/20 border-amber-500 text-amber-300 shadow-glow-amber scale-105' 
                                : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'}`}
                          >
                            <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px]
                              ${isAlertTarget ? 'bg-amber-500 text-dark-900 font-bold' : 'bg-amber-600/40 text-amber-400'}`}>
                              {isAlertTarget ? '🔔' : s.order}
                            </span>
                            {s.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Trip info */}
                {selBusTrip && (
                  <div className="mt-4 pt-4 border-t border-white/5 flex items-center gap-2 text-xs text-gray-500">
                    <FiClock className="text-purple-400" />
                    Trip started: {selBusTrip.startTime ? new Date(selBusTrip.startTime).toLocaleTimeString() : '—'}
                    &nbsp;·&nbsp; {livePassengers} passengers
                  </div>
                )}
              </div>
            ) : (
              <div className="glass-card p-6 flex items-center gap-4">
                <FiAlertCircle className="text-gray-600 text-2xl flex-shrink-0" />
                <div>
                  <p className="text-white font-medium">Select a bus to view details</p>
                  <p className="text-gray-500 text-sm">Click on a bus card or map marker to track it</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default StudentDashboard;
