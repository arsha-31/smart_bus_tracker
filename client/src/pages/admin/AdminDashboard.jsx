import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { busAPI, routeAPI, tripAPI, authAPI, statsAPI, locationAPI } from '../../services/api';
import MapView from '../../components/MapView';
import BusInfoCard from '../../components/BusInfoCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import Navbar from '../../components/Navbar';
import toast from 'react-hot-toast';
import {
  FiTruck, FiMap, FiUsers, FiActivity, FiPlus, FiEdit2,
  FiRefreshCw, FiAlertCircle, FiX, FiTrash2, FiMapPin,
  FiToggleLeft, FiToggleRight, FiUserCheck, FiUserX,
  FiBarChart2, FiRadio, FiCheckCircle,
} from 'react-icons/fi';

/* ─── Helpers ──────────────────────────────────────────────────────────────── */
const EMPTY_BUS   = { busNumber: '', plateNumber: '', capacity: '', model: '', driver: '', assignedRoute: '', status: 'inactive' };
const EMPTY_ROUTE = { name: '', description: '', totalDistance: '', estimatedDuration: '' };
const EMPTY_STOP  = { name: '', lat: '', lng: '', order: '' };
const EMPTY_TRIP  = { bus: '', driver: '', route: '' };

/* ─── Sub-components ───────────────────────────────────────────────────────── */
const StatCard = ({ icon: Icon, label, value, sub, color }) => (
  <div className="stat-card">
    <div className="flex items-center justify-between mb-3">
      <span className="text-gray-400 text-sm font-medium">{label}</span>
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
        <Icon className="text-white" size={16} />
      </div>
    </div>
    <p className="text-3xl font-bold text-white">{value ?? '—'}</p>
    {sub && <p className="text-gray-500 text-xs mt-1">{sub}</p>}
  </div>
);

const Modal = ({ title, onClose, children, wide = false }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4 animate-fade-in">
    <div className={`glass-card w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} p-6 animate-slide-up max-h-[90vh] overflow-y-auto`}>
      <div className="flex justify-between items-center mb-5">
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/10">
          <FiX size={20} />
        </button>
      </div>
      {children}
    </div>
  </div>
);

const Field = ({ label, children }) => (
  <div>
    <label className="block text-sm text-gray-300 mb-1.5 font-medium">{label}</label>
    {children}
  </div>
);

/* ─── Admin Dashboard ─────────────────────────────────────────────────────── */
const AdminDashboard = () => {
  const { user } = useAuth();
  const { busLocations, connected } = useSocket();

  const [buses,   setBuses]   = useState([]);
  const [routes,  setRoutes]  = useState([]);
  const [trips,   setTrips]   = useState([]);
  const [users,   setUsers]   = useState([]);
  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab,     setTab]     = useState('overview');
  const [selBus,  setSelBus]  = useState(null);

  // Modal state: null | 'addBus' | 'editBus' | 'addRoute' | 'editRoute' | 'addTrip'
  const [modal,       setModal]       = useState(null);
  const [editTarget,  setEditTarget]  = useState(null); // record being edited

  // Form states
  const [busForm,   setBusForm]   = useState(EMPTY_BUS);
  const [routeForm, setRouteForm] = useState(EMPTY_ROUTE);
  const [stops,     setStops]     = useState([]);       // for route stops editor
  const [stopDraft, setStopDraft] = useState(EMPTY_STOP);
  const [tripForm,  setTripForm]  = useState(EMPTY_TRIP);

  // History tab
  const [historyBusId,   setHistoryBusId]   = useState('');
  const [historyData,    setHistoryData]     = useState([]);
  const [historyLoading, setHistoryLoading]  = useState(false);

  const fetchHistory = async () => {
    if (!historyBusId) return toast.error('Select a bus first');
    setHistoryLoading(true);
    try {
      const res = await locationAPI.getHistory(historyBusId, { limit: 50 });
      setHistoryData(res.data.data || []);
      if ((res.data.data || []).length === 0) toast('No location history for this bus', { icon: '📍' });
    } catch { toast.error('Failed to load history'); }
    finally { setHistoryLoading(false); }
  };

  /* ── Fetch ── */
  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [b, r, t, u, s] = await Promise.all([
        busAPI.getAll(),
        routeAPI.getAll(),
        tripAPI.getAll(),
        authAPI.getUsers(),
        statsAPI.get(),
      ]);
      setBuses(b.data.data || []);
      setRoutes(r.data.data || []);
      setTrips(t.data.data || []);
      setUsers(u.data.data || []);
      setStats(s.data.data || null);
    } catch { toast.error('Failed to load data'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  /* ── Derived data ── */
  const drivers   = users.filter(u => u.role === 'driver');
  const students  = users.filter(u => u.role === 'student');
  const activeBuses = buses.filter(b => b.status === 'active').length;
  const activeTrips = trips.filter(t => t.status === 'active').length;

  const mapBuses = buses
    .filter(b => b.status === 'active')
    .map(b => {
      const live = busLocations[b._id];
      return { ...b, busId: b._id, lat: live?.lat ?? b.currentLocation?.lat, lng: live?.lng ?? b.currentLocation?.lng, speed: live?.speed };
    });

  /* ─────────────────────────────────────────────────────────────────────────
     BUS HANDLERS
  ────────────────────────────────────────────────────────────────────────── */
  const openAddBus = () => {
    setBusForm(EMPTY_BUS);
    setEditTarget(null);
    setModal('addBus');
  };

  const openEditBus = (bus) => {
    setBusForm({
      busNumber:     bus.busNumber || '',
      plateNumber:   bus.plateNumber || '',
      capacity:      String(bus.capacity || ''),
      model:         bus.model || '',
      driver:        bus.driver?._id || bus.driver || '',
      assignedRoute: bus.assignedRoute?._id || bus.assignedRoute || '',
      status:        bus.status || 'inactive',
    });
    setEditTarget(bus);
    setModal('editBus');
  };

  const handleSaveBus = async (e) => {
    e.preventDefault();
    const payload = {
      ...busForm,
      capacity: Number(busForm.capacity),
      driver:        busForm.driver        || null,
      assignedRoute: busForm.assignedRoute || null,
    };
    try {
      if (editTarget) {
        await busAPI.update(editTarget._id, payload);
        toast.success('Bus updated!');
      } else {
        await busAPI.create(payload);
        toast.success('Bus added!');
      }
      setModal(null);
      fetchAll();
    } catch (err) { toast.error(err?.message || 'Operation failed'); }
  };

  const handleDeleteBus = async (id) => {
    if (!window.confirm('Permanently delete this bus?')) return;
    try { await busAPI.delete(id); toast.success('Bus removed'); fetchAll(); }
    catch { toast.error('Delete failed'); }
  };

  /* ─────────────────────────────────────────────────────────────────────────
     ROUTE HANDLERS (with Stops management)
  ────────────────────────────────────────────────────────────────────────── */
  const openAddRoute = () => {
    setRouteForm(EMPTY_ROUTE);
    setStops([]);
    setStopDraft(EMPTY_STOP);
    setEditTarget(null);
    setModal('addRoute');
  };

  const openEditRoute = (route) => {
    setRouteForm({
      name:              route.name || '',
      description:       route.description || '',
      totalDistance:     String(route.totalDistance || ''),
      estimatedDuration: String(route.estimatedDuration || ''),
    });
    setStops(route.stops ? [...route.stops].sort((a, b) => a.order - b.order) : []);
    setStopDraft(EMPTY_STOP);
    setEditTarget(route);
    setModal('editRoute');
  };

  const addStop = () => {
    if (!stopDraft.name || stopDraft.lat === '' || stopDraft.lng === '') {
      return toast.error('Stop name, lat, and lng are required');
    }
    const order = stops.length + 1;
    setStops(prev => [...prev, { ...stopDraft, lat: Number(stopDraft.lat), lng: Number(stopDraft.lng), order: Number(stopDraft.order) || order }]);
    setStopDraft(EMPTY_STOP);
  };

  const removeStop = (idx) => setStops(prev => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i + 1 })));

  const handleSaveRoute = async (e) => {
    e.preventDefault();
    const payload = {
      ...routeForm,
      totalDistance:     Number(routeForm.totalDistance)     || 0,
      estimatedDuration: Number(routeForm.estimatedDuration) || 0,
      stops,
    };
    try {
      if (editTarget) {
        await routeAPI.update(editTarget._id, payload);
        toast.success('Route updated!');
      } else {
        await routeAPI.create(payload);
        toast.success('Route created!');
      }
      setModal(null);
      fetchAll();
    } catch (err) { toast.error(err?.message || 'Operation failed'); }
  };

  const handleDeleteRoute = async (id) => {
    if (!window.confirm('Deactivate this route?')) return;
    try { await routeAPI.delete(id); toast.success('Route deactivated'); fetchAll(); }
    catch { toast.error('Failed'); }
  };

  /* ─────────────────────────────────────────────────────────────────────────
     TRIP HANDLERS
  ────────────────────────────────────────────────────────────────────────── */
  const handleAddTrip = async (e) => {
    e.preventDefault();
    try {
      await tripAPI.create(tripForm);
      toast.success('Trip scheduled!');
      setModal(null);
      setTripForm(EMPTY_TRIP);
      fetchAll();
    } catch (err) { toast.error(err?.message || 'Failed'); }
  };

  /* ─────────────────────────────────────────────────────────────────────────
     USER HANDLERS
  ────────────────────────────────────────────────────────────────────────── */
  const toggleUserActive = async (u) => {
    try {
      await authAPI.updateUser(u._id, { isActive: !u.isActive });
      toast.success(`${u.name} ${!u.isActive ? 'activated' : 'deactivated'}`);
      fetchAll();
    } catch { toast.error('Update failed'); }
  };

  const changeUserRole = async (u, newRole) => {
    if (!window.confirm(`Change ${u.name}'s role to ${newRole}?`)) return;
    try {
      await authAPI.updateUser(u._id, { role: newRole });
      toast.success('Role updated');
      fetchAll();
    } catch { toast.error('Update failed'); }
  };

  const assignBusToDriver = async (userId, busId) => {
    try {
      await authAPI.updateUser(userId, { assignedBus: busId || null });
      if (busId) await busAPI.update(busId, { driver: userId });
      toast.success('Bus assignment updated');
      fetchAll();
    } catch { toast.error('Assignment failed'); }
  };

  /* ── Loading ── */
  if (loading) return (
    <>
      <Navbar />
      <div className="flex-1 flex items-center justify-center h-[60vh]">
        <LoadingSpinner text="Loading admin data..." />
      </div>
    </>
  );

  const TABS = ['overview', 'buses', 'routes', 'trips', 'users', 'history', 'analytics'];

  return (
    <div className="min-h-screen bg-dark-900 flex flex-col">
      <Navbar />

      <main className="page-container flex-1">
        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
            <p className="text-gray-400 text-sm mt-0.5">
              Welcome back, <span className="text-primary-400">{user?.name}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
              connected
                ? 'bg-emerald-900/30 border-emerald-500/30 text-emerald-400'
                : 'bg-red-900/30 border-red-500/30 text-red-400'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-400 live-dot' : 'bg-red-400'}`} />
              {connected ? 'System Live' : 'Disconnected'}
            </div>
            <button onClick={fetchAll} className="btn-secondary flex items-center gap-2 text-sm py-2">
              <FiRefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>

        {/* ── Stats ── */}
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
          <StatCard icon={FiTruck}      label="Active Buses"   value={stats?.buses.active ?? activeBuses}       sub={`of ${stats?.buses.total ?? buses.length} total`}        color="bg-gradient-to-br from-blue-600 to-blue-800" />
          <StatCard icon={FiActivity}   label="Live Trips"     value={stats?.trips.active ?? activeTrips}       sub="currently running"                                      color="bg-gradient-to-br from-emerald-600 to-emerald-800" />
          <StatCard icon={FiCheckCircle}label="Completed"      value={stats?.trips.completed ?? '—'}            sub="trips finished"                                         color="bg-gradient-to-br from-teal-600 to-teal-800" />
          <StatCard icon={FiRadio}      label="Broadcasting"   value={stats?.live.broadcastingBuses ?? '—'}     sub="buses pinging now"                                      color="bg-gradient-to-br from-rose-600 to-rose-800" />
          <StatCard icon={FiUsers}      label="Drivers"        value={stats?.users.drivers ?? drivers.length}   sub="registered"                                             color="bg-gradient-to-br from-purple-600 to-purple-800" />
          <StatCard icon={FiMap}        label="Routes"         value={stats?.routes.total ?? routes.length}     sub="active routes"                                          color="bg-gradient-to-br from-amber-600 to-amber-800" />
        </div>

        {/* ── Tabs ── */}
        <div className="flex gap-1 mb-6 glass-card p-1 w-fit overflow-x-auto">
          {TABS.map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-xl text-sm font-medium capitalize transition-all duration-200 whitespace-nowrap
                ${tab === t ? 'bg-primary-600 text-white shadow-glow-blue' : 'text-gray-400 hover:text-white'}`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            OVERVIEW TAB
        ══════════════════════════════════════════════════════════════════ */}
        {tab === 'overview' && (
          <div className="grid lg:grid-cols-3 gap-6 animate-fade-in">
            <div className="lg:col-span-2">
              <div className="glass-card p-4 h-[480px]">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-semibold text-white">Live Fleet Map</h2>
                  <span className="text-xs text-gray-500">{mapBuses.length} bus{mapBuses.length !== 1 ? 'es' : ''} active</span>
                </div>
                <div className="h-[420px]">
                  <MapView buses={mapBuses} height="420px" onBusClick={setSelBus} />
                </div>
              </div>
            </div>

            <div className="space-y-4 overflow-y-auto max-h-[500px] pr-1">
              <h2 className="font-semibold text-white">Active Buses</h2>
              {mapBuses.length === 0
                ? (
                  <div className="glass-card p-6 text-center text-gray-500 text-sm">
                    <FiAlertCircle className="mx-auto mb-2 text-2xl" />
                    No active buses
                  </div>
                )
                : mapBuses.map(b => (
                  <BusInfoCard
                    key={b._id}
                    bus={b}
                    location={busLocations[b._id] || b.currentLocation}
                    isSelected={selBus?._id === b._id}
                    onClick={() => setSelBus(b)}
                  />
                ))
              }
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            BUSES TAB
        ══════════════════════════════════════════════════════════════════ */}
        {tab === 'buses' && (
          <div className="animate-fade-in">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-semibold text-white">Fleet Management</h2>
              <button onClick={openAddBus} className="btn-primary flex items-center gap-2 text-sm py-2">
                <FiPlus /> Add Bus
              </button>
            </div>
            <div className="glass-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-white/10 text-gray-400 text-xs uppercase tracking-wide">
                    <tr>
                      {['Bus No.', 'Plate', 'Capacity', 'Driver', 'Route', 'Status', 'Actions'].map(h => (
                        <th key={h} className="px-4 py-3 text-left font-medium whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {buses.map(b => (
                      <tr key={b._id} className="hover:bg-white/3 transition-colors">
                        <td className="px-4 py-3 font-medium text-white whitespace-nowrap">{b.busNumber}</td>
                        <td className="px-4 py-3 text-gray-400 font-mono text-xs">{b.plateNumber}</td>
                        <td className="px-4 py-3 text-gray-400">{b.capacity}</td>
                        <td className="px-4 py-3 text-gray-400 whitespace-nowrap">
                          {b.driver?.name || <span className="text-gray-600 italic">Unassigned</span>}
                        </td>
                        <td className="px-4 py-3 text-gray-400 whitespace-nowrap">
                          {b.assignedRoute?.name || <span className="text-gray-600 italic">None</span>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={
                            b.status === 'active'      ? 'badge-active'   :
                            b.status === 'maintenance' ? 'badge-warning'  : 'badge-inactive'
                          }>
                            {b.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => openEditBus(b)}
                              className="text-blue-400 hover:text-blue-300 text-xs px-2 py-1 rounded-lg hover:bg-blue-900/20 transition-all flex items-center gap-1"
                            >
                              <FiEdit2 size={12} /> Edit
                            </button>
                            <button
                              onClick={() => handleDeleteBus(b._id)}
                              className="text-red-400 hover:text-red-300 text-xs px-2 py-1 rounded-lg hover:bg-red-900/20 transition-all flex items-center gap-1"
                            >
                              <FiTrash2 size={12} /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {buses.length === 0 && <div className="text-center py-12 text-gray-500">No buses registered</div>}
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            ROUTES TAB
        ══════════════════════════════════════════════════════════════════ */}
        {tab === 'routes' && (
          <div className="animate-fade-in">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-semibold text-white">Route Management</h2>
              <button onClick={openAddRoute} className="btn-primary flex items-center gap-2 text-sm py-2">
                <FiPlus /> Add Route
              </button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {routes.map(r => (
                <div key={r._id} className="glass-card p-5 hover:border-primary-500/30 transition-all">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold text-white">{r.name}</h3>
                    <div className="flex gap-1">
                      <button
                        onClick={() => openEditRoute(r)}
                        className="text-blue-400 hover:text-blue-300 p-1 rounded-lg hover:bg-blue-900/20 transition-all"
                        title="Edit route"
                      >
                        <FiEdit2 size={14} />
                      </button>
                      <button
                        onClick={() => handleDeleteRoute(r._id)}
                        className="text-red-400 hover:text-red-300 p-1 rounded-lg hover:bg-red-900/20 transition-all"
                        title="Deactivate route"
                      >
                        <FiTrash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <p className="text-gray-500 text-xs mb-3">{r.description || 'No description'}</p>
                  <div className="flex gap-4 text-xs text-gray-400 mb-3">
                    <span>📍 {r.stops?.length || 0} stops</span>
                    {r.totalDistance > 0 && <span>📏 {r.totalDistance} km</span>}
                    {r.estimatedDuration > 0 && <span>⏱ {r.estimatedDuration} min</span>}
                  </div>
                  <div className="space-y-1">
                    {r.stops?.sort((a, b) => a.order - b.order).slice(0, 4).map(s => (
                      <div key={s._id || s.name} className="flex items-center gap-2 text-xs text-gray-500">
                        <span className="w-4 h-4 rounded-full bg-amber-600/30 text-amber-400 flex items-center justify-center text-[10px] flex-shrink-0">
                          {s.order}
                        </span>
                        {s.name}
                      </div>
                    ))}
                    {r.stops?.length > 4 && (
                      <div className="text-xs text-gray-600 pl-6">+{r.stops.length - 4} more stops</div>
                    )}
                  </div>
                </div>
              ))}
              {routes.length === 0 && (
                <div className="col-span-3 text-center py-12 text-gray-500">No routes configured</div>
              )}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            TRIPS TAB
        ══════════════════════════════════════════════════════════════════ */}
        {tab === 'trips' && (
          <div className="animate-fade-in">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-semibold text-white">Trip Management</h2>
              <button onClick={() => { setTripForm(EMPTY_TRIP); setModal('addTrip'); }} className="btn-primary flex items-center gap-2 text-sm py-2">
                <FiPlus /> Schedule Trip
              </button>
            </div>
            <div className="space-y-3">
              {trips.map(t => (
                <div key={t._id} className="glass-card p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={
                        t.status === 'active'    ? 'badge-active'   :
                        t.status === 'completed' ? 'badge-inactive' :
                        t.status === 'scheduled' ? 'badge-warning'  : 'badge-danger'
                      }>{t.status}</span>
                      <span className="text-white font-medium text-sm">{t.bus?.busNumber || '—'}</span>
                    </div>
                    <p className="text-gray-400 text-xs">
                      Driver: {t.driver?.name || '—'} &nbsp;·&nbsp; Route: {t.route?.name || '—'}
                    </p>
                    {t.startTime && <p className="text-gray-500 text-xs mt-1">Started: {new Date(t.startTime).toLocaleString()}</p>}
                    {t.endTime   && <p className="text-gray-500 text-xs">Ended: {new Date(t.endTime).toLocaleString()}</p>}
                  </div>
                </div>
              ))}
              {trips.length === 0 && <div className="text-center py-12 text-gray-500">No trips found</div>}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            USERS TAB
        ══════════════════════════════════════════════════════════════════ */}
        {tab === 'users' && (
          <div className="animate-fade-in">
            <h2 className="font-semibold text-white mb-4">User Management</h2>
            <div className="glass-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-white/10 text-gray-400 text-xs uppercase">
                    <tr>
                      {['Name', 'Email', 'Role', 'Phone', 'Assigned Bus', 'Status', 'Actions'].map(h => (
                        <th key={h} className="px-4 py-3 text-left whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {users.map(u => (
                      <tr key={u._id} className="hover:bg-white/3 transition-colors">
                        <td className="px-4 py-3 text-white font-medium whitespace-nowrap">{u.name}</td>
                        <td className="px-4 py-3 text-gray-400 text-xs">{u.email}</td>
                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            onChange={e => changeUserRole(u, e.target.value)}
                            disabled={u._id === user?._id}
                            className="bg-dark-700 border border-white/10 text-gray-300 text-xs rounded-lg px-2 py-1 focus:outline-none focus:border-primary-500 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <option value="admin">admin</option>
                            <option value="driver">driver</option>
                            <option value="student">student</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{u.phone || '—'}</td>
                        <td className="px-4 py-3">
                          {u.role === 'driver' ? (
                            <select
                              value={u.assignedBus?._id || u.assignedBus || ''}
                              onChange={e => assignBusToDriver(u._id, e.target.value)}
                              className="bg-dark-700 border border-white/10 text-gray-300 text-xs rounded-lg px-2 py-1 focus:outline-none focus:border-primary-500 max-w-[130px]"
                            >
                              <option value="">Unassigned</option>
                              {buses.map(b => (
                                <option key={b._id} value={b._id}>{b.busNumber}</option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-gray-600 text-xs italic">N/A</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={u.isActive ? 'badge-active' : 'badge-danger'}>
                            {u.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => toggleUserActive(u)}
                            disabled={u._id === user?._id}
                            title={u.isActive ? 'Deactivate user' : 'Activate user'}
                            className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed
                              ${u.isActive
                                ? 'text-red-400 hover:text-red-300 hover:bg-red-900/20'
                                : 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-900/20'
                              }`}
                          >
                            {u.isActive
                              ? <><FiUserX size={12} /> Deactivate</>
                              : <><FiUserCheck size={12} /> Activate</>
                            }
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            HISTORY TAB
        ══════════════════════════════════════════════════════════════════ */}
        {tab === 'history' && (
          <div className="animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
              <h2 className="font-semibold text-white flex items-center gap-2">
                <FiBarChart2 className="text-primary-400" /> Location History
              </h2>
              <div className="flex items-center gap-2 sm:ml-auto flex-wrap">
                <select
                  value={historyBusId}
                  onChange={e => { setHistoryBusId(e.target.value); setHistoryData([]); }}
                  className="input-field py-2 text-sm max-w-[220px]"
                >
                  <option value="">— Select a bus —</option>
                  {buses.map(b => (
                    <option key={b._id} value={b._id}>{b.busNumber} — {b.plateNumber}</option>
                  ))}
                </select>
                <button
                  onClick={fetchHistory}
                  disabled={!historyBusId || historyLoading}
                  className="btn-primary text-sm py-2 flex items-center gap-2 disabled:opacity-50"
                >
                  {historyLoading
                    ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    : <FiRefreshCw size={14} />}
                  Load History
                </button>
              </div>
            </div>

            {historyData.length === 0 && !historyLoading && (
              <div className="glass-card p-12 text-center">
                <FiMapPin className="mx-auto mb-3 text-3xl text-gray-600" />
                <p className="text-gray-400 font-medium">No history loaded</p>
                <p className="text-gray-600 text-sm mt-1">Select a bus and click Load History</p>
              </div>
            )}

            {historyData.length > 0 && (
              <div className="glass-card overflow-hidden">
                <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between">
                  <span className="text-sm text-gray-400">
                    Showing last <span className="text-white font-medium">{historyData.length}</span> pings
                  </span>
                  <span className="text-xs text-gray-600">
                    {buses.find(b => b._id === historyBusId)?.busNumber}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-white/10 text-gray-400 text-xs uppercase tracking-wide">
                      <tr>
                        {['#', 'Time', 'Latitude', 'Longitude', 'Speed', 'Accuracy'].map(h => (
                          <th key={h} className="px-4 py-3 text-left font-medium whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {historyData.map((loc, i) => (
                        <tr key={loc._id || i} className="hover:bg-white/3 transition-colors">
                          <td className="px-4 py-2.5 text-gray-600 text-xs">{historyData.length - i}</td>
                          <td className="px-4 py-2.5 text-gray-300 whitespace-nowrap text-xs">
                            {loc.createdAt ? new Date(loc.createdAt).toLocaleString() : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-white font-mono text-xs">{Number(loc.lat ?? loc.coordinates?.[1]).toFixed(6)}</td>
                          <td className="px-4 py-2.5 text-white font-mono text-xs">{Number(loc.lng ?? loc.coordinates?.[0]).toFixed(6)}</td>
                          <td className="px-4 py-2.5">
                            {loc.speed != null
                              ? <span className="badge-active">{loc.speed} km/h</span>
                              : <span className="text-gray-600 text-xs">—</span>}
                          </td>
                          <td className="px-4 py-2.5 text-gray-500 text-xs">
                            {loc.accuracy != null ? `±${Math.round(loc.accuracy)}m` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            ANALYTICS TAB
        ══════════════════════════════════════════════════════════════════ */}
        {tab === 'analytics' && (
          <div className="space-y-6 animate-fade-in">
            <h2 className="font-semibold text-white mb-4">System Analytics</h2>
            
            <div className="grid md:grid-cols-2 gap-6">
              {/* Trip Distribution */}
              <div className="glass-card p-6">
                <h3 className="text-white font-medium mb-4 flex items-center gap-2">
                  📊 Trip Status Distribution
                </h3>
                {stats?.trips ? (
                  <div className="space-y-4">
                    {[
                      { key: 'scheduled', label: 'Scheduled', val: stats.trips.breakdown?.scheduled ?? 0, color: 'bg-amber-500' },
                      { key: 'active', label: 'Active', val: stats.trips.breakdown?.active ?? 0, color: 'bg-emerald-500' },
                      { key: 'completed', label: 'Completed', val: stats.trips.breakdown?.completed ?? 0, color: 'bg-indigo-500' },
                      { key: 'cancelled', label: 'Cancelled', val: stats.trips.breakdown?.cancelled ?? 0, color: 'bg-red-500' },
                    ].map((item) => {
                      const pct = stats.trips.total > 0 ? Math.round((item.val / stats.trips.total) * 100) : 0;
                      return (
                        <div key={item.key} className="space-y-1.5">
                          <div className="flex justify-between text-xs text-gray-400">
                            <span>{item.label}</span>
                            <span className="font-semibold text-white">{item.val} ({pct}%)</span>
                          </div>
                          <div className="w-full h-2.5 bg-white/5 rounded-full overflow-hidden">
                            <div className={`h-full ${item.color} rounded-full`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-gray-500 text-sm">No trip data available</p>
                )}
              </div>

              {/* Occupancy Distribution */}
              <div className="glass-card p-6">
                <h3 className="text-white font-medium mb-4 flex items-center gap-2">
                  👥 Live & Historical Bus Occupancy
                </h3>
                {stats?.occupancy ? (
                  <div className="flex items-end justify-between h-48 pt-4 px-2">
                    {[
                      { key: 'empty', label: 'Empty', val: stats.occupancy.empty ?? 0, color: 'from-emerald-500 to-emerald-600' },
                      { key: 'light', label: 'Light', val: stats.occupancy.light ?? 0, color: 'from-blue-500 to-blue-600' },
                      { key: 'moderate', label: 'Moderate', val: stats.occupancy.moderate ?? 0, color: 'from-amber-500 to-amber-600' },
                      { key: 'full', label: 'Full', val: stats.occupancy.full ?? 0, color: 'from-red-500 to-red-600' },
                    ].map((item) => {
                      const maxVal = Math.max(...Object.values(stats.occupancy), 1);
                      const heightPct = Math.round((item.val / maxVal) * 80) + 10;
                      return (
                        <div key={item.key} className="flex flex-col items-center gap-2 flex-1">
                          <span className="text-xs font-semibold text-white">{item.val}</span>
                          <div className="w-10 bg-white/5 rounded-t-lg relative flex items-end h-32 overflow-hidden">
                            <div
                              className={`w-full bg-gradient-to-t ${item.color} rounded-t-lg transition-all duration-500`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-gray-400 font-medium mt-1">{item.label}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-gray-500 text-sm">No occupancy data available</p>
                )}
              </div>
            </div>

            {/* Fleet Utilization Metrics */}
            <div className="glass-card p-6">
              <h3 className="text-white font-medium mb-4 flex items-center gap-2">
                📈 Fleet Utilization Metrics
              </h3>
              <div className="grid sm:grid-cols-3 gap-4">
                {[
                  {
                    label: 'Bus Utilization',
                    val: buses.length > 0 ? `${Math.round((activeBuses / buses.length) * 100)}%` : '0%',
                    desc: 'Active buses relative to fleet size',
                  },
                  {
                    label: 'Driver Availability',
                    val: drivers.length > 0 ? `${Math.round((buses.filter(b => b.driver).length / drivers.length) * 100)}%` : '0%',
                    desc: 'Drivers currently assigned to buses',
                  },
                  {
                    label: 'Active Route Coverage',
                    val: routes.length > 0 ? `${Math.round((buses.filter(b => b.status === 'active' && b.assignedRoute).length / routes.length) * 100)}%` : '0%',
                    desc: 'Routes active out of total configured',
                  },
                ].map((metric) => (
                  <div key={metric.label} className="bg-white/5 rounded-2xl p-4 border border-white/5 hover:border-primary-500/20 transition-all">
                    <p className="text-gray-400 text-xs font-medium mb-1">{metric.label}</p>
                    <p className="text-3xl font-bold text-white mb-2">{metric.val}</p>
                    <p className="text-gray-500 text-[10px] leading-relaxed">{metric.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ══════════════════════════════════════════════════════════════════════
          MODALS
      ══════════════════════════════════════════════════════════════════════ */}

      {/* ── Add / Edit Bus ── */}
      {(modal === 'addBus' || modal === 'editBus') && (
        <Modal
          title={modal === 'editBus' ? `Edit Bus — ${editTarget?.busNumber}` : 'Add New Bus'}
          onClose={() => setModal(null)}
        >
          <form onSubmit={handleSaveBus} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Bus Number">
                <input
                  className="input-field"
                  placeholder="e.g. BUS-001"
                  value={busForm.busNumber}
                  required
                  onChange={e => setBusForm({ ...busForm, busNumber: e.target.value })}
                />
              </Field>
              <Field label="Plate Number">
                <input
                  className="input-field uppercase"
                  placeholder="e.g. DL01AB1234"
                  value={busForm.plateNumber}
                  required
                  onChange={e => setBusForm({ ...busForm, plateNumber: e.target.value.toUpperCase() })}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Capacity">
                <input
                  type="number"
                  className="input-field"
                  placeholder="e.g. 45"
                  value={busForm.capacity}
                  required
                  min="1"
                  onChange={e => setBusForm({ ...busForm, capacity: e.target.value })}
                />
              </Field>
              <Field label="Model (optional)">
                <input
                  className="input-field"
                  placeholder="e.g. Tata Starbus"
                  value={busForm.model}
                  onChange={e => setBusForm({ ...busForm, model: e.target.value })}
                />
              </Field>
            </div>

            <Field label="Assign Driver">
              <select
                className="input-field"
                value={busForm.driver}
                onChange={e => setBusForm({ ...busForm, driver: e.target.value })}
              >
                <option value="">— Unassigned —</option>
                {drivers.map(d => (
                  <option key={d._id} value={d._id}>{d.name} ({d.email})</option>
                ))}
              </select>
            </Field>

            <Field label="Assign Route">
              <select
                className="input-field"
                value={busForm.assignedRoute}
                onChange={e => setBusForm({ ...busForm, assignedRoute: e.target.value })}
              >
                <option value="">— No Route —</option>
                {routes.map(r => (
                  <option key={r._id} value={r._id}>{r.name}</option>
                ))}
              </select>
            </Field>

            <Field label="Status">
              <select
                className="input-field"
                value={busForm.status}
                onChange={e => setBusForm({ ...busForm, status: e.target.value })}
              >
                <option value="inactive">Inactive</option>
                <option value="active">Active</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </Field>

            <div className="flex gap-3 pt-2">
              <button type="submit" className="btn-primary flex-1">
                {modal === 'editBus' ? 'Save Changes' : 'Add Bus'}
              </button>
              <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Add / Edit Route (with Stops) ── */}
      {(modal === 'addRoute' || modal === 'editRoute') && (
        <Modal
          title={modal === 'editRoute' ? `Edit Route — ${editTarget?.name}` : 'Create Route'}
          onClose={() => setModal(null)}
          wide
        >
          <form onSubmit={handleSaveRoute} className="space-y-5">
            <Field label="Route Name">
              <input
                className="input-field"
                placeholder="e.g. Campus – City Center"
                required
                value={routeForm.name}
                onChange={e => setRouteForm({ ...routeForm, name: e.target.value })}
              />
            </Field>

            <Field label="Description">
              <textarea
                className="input-field resize-none h-16"
                placeholder="Optional route description"
                value={routeForm.description}
                onChange={e => setRouteForm({ ...routeForm, description: e.target.value })}
              />
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Total Distance (km)">
                <input
                  type="number"
                  className="input-field"
                  placeholder="e.g. 12"
                  min="0"
                  value={routeForm.totalDistance}
                  onChange={e => setRouteForm({ ...routeForm, totalDistance: e.target.value })}
                />
              </Field>
              <Field label="Est. Duration (min)">
                <input
                  type="number"
                  className="input-field"
                  placeholder="e.g. 35"
                  min="0"
                  value={routeForm.estimatedDuration}
                  onChange={e => setRouteForm({ ...routeForm, estimatedDuration: e.target.value })}
                />
              </Field>
            </div>

            {/* ── Stops Editor ── */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm text-gray-300 font-medium flex items-center gap-1.5">
                  <FiMapPin className="text-amber-400" /> Route Stops ({stops.length})
                </label>
              </div>

              {/* Existing stops list */}
              {stops.length > 0 && (
                <div className="space-y-2 mb-3">
                  {stops.map((s, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2">
                      <span className="w-5 h-5 rounded-full bg-amber-600/30 text-amber-400 flex items-center justify-center text-[10px] flex-shrink-0">
                        {s.order}
                      </span>
                      <span className="text-white text-sm flex-1">{s.name}</span>
                      <span className="text-gray-500 text-xs font-mono">
                        {Number(s.lat).toFixed(4)}, {Number(s.lng).toFixed(4)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeStop(idx)}
                        className="text-red-400 hover:text-red-300 p-1 rounded hover:bg-red-900/20 transition-all"
                      >
                        <FiX size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Add stop inline form */}
              <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                <p className="text-xs text-gray-500 mb-2 font-medium uppercase tracking-wide">Add Stop</p>
                <div className="grid grid-cols-3 gap-2 mb-2">
                  <input
                    className="input-field py-2 text-sm col-span-3"
                    placeholder="Stop name (e.g. Main Campus Gate)"
                    value={stopDraft.name}
                    onChange={e => setStopDraft({ ...stopDraft, name: e.target.value })}
                  />
                  <input
                    type="number"
                    step="any"
                    className="input-field py-2 text-sm"
                    placeholder="Latitude"
                    value={stopDraft.lat}
                    onChange={e => setStopDraft({ ...stopDraft, lat: e.target.value })}
                  />
                  <input
                    type="number"
                    step="any"
                    className="input-field py-2 text-sm"
                    placeholder="Longitude"
                    value={stopDraft.lng}
                    onChange={e => setStopDraft({ ...stopDraft, lng: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={addStop}
                    className="btn-secondary py-2 text-sm flex items-center justify-center gap-1"
                  >
                    <FiPlus size={14} /> Add
                  </button>
                </div>
                <p className="text-xs text-gray-600">
                  💡 Get coordinates from Google Maps → right-click any location → copy lat/lng
                </p>
              </div>
            </div>

            <div className="flex gap-3 pt-1">
              <button type="submit" className="btn-primary flex-1">
                {modal === 'editRoute' ? 'Save Changes' : 'Create Route'}
              </button>
              <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Schedule Trip ── */}
      {modal === 'addTrip' && (
        <Modal title="Schedule Trip" onClose={() => setModal(null)}>
          <form onSubmit={handleAddTrip} className="space-y-4">
            {[
              { name: 'bus',    label: 'Bus',    optSrc: buses,                          valFn: b => b._id, lblFn: b => `${b.busNumber} — ${b.plateNumber}` },
              { name: 'driver', label: 'Driver', optSrc: drivers,                        valFn: u => u._id, lblFn: u => u.name },
              { name: 'route',  label: 'Route',  optSrc: routes,                         valFn: r => r._id, lblFn: r => r.name },
            ].map(({ name, label, optSrc, valFn, lblFn }) => (
              <Field key={name} label={label}>
                <select
                  className="input-field"
                  required
                  value={tripForm[name]}
                  onChange={e => setTripForm({ ...tripForm, [name]: e.target.value })}
                >
                  <option value="">Select {label}</option>
                  {optSrc.map(o => (
                    <option key={valFn(o)} value={valFn(o)}>{lblFn(o)}</option>
                  ))}
                </select>
              </Field>
            ))}
            <div className="flex gap-3 pt-2">
              <button type="submit" className="btn-primary flex-1">Schedule Trip</button>
              <button type="button" onClick={() => setModal(null)} className="btn-secondary flex-1">Cancel</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default AdminDashboard;
