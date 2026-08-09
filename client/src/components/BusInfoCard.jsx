import { FiTruck, FiUser, FiNavigation, FiClock, FiMapPin } from 'react-icons/fi';
import { useSocket } from '../context/SocketContext';

const statusConfig = {
  active:   { label: 'Active',    className: 'badge-active'   },
  inactive: { label: 'Inactive',  className: 'badge-inactive' },
  scheduled:{ label: 'Scheduled', className: 'badge-warning'  },
  completed:{ label: 'Completed', className: 'badge-inactive' },
};

const occupancyConfig = {
  empty:    { label: 'Empty',      color: 'text-emerald-400 bg-emerald-950/30 border-emerald-500/20' },
  light:    { label: 'Light Load', color: 'text-blue-400 bg-blue-950/30 border-blue-500/20' },
  moderate: { label: 'Moderate',   color: 'text-amber-400 bg-amber-950/30 border-amber-500/20' },
  full:     { label: 'Full',       color: 'text-red-400 bg-red-950/30 border-red-500/20' },
};

const BusInfoCard = ({ bus, location, trip, onClick, isSelected = false }) => {
  const { tripOccupancies } = useSocket();
  const status   = bus?.status || 'inactive';
  const hasLive  = location?.lat != null;
  const cfg      = statusConfig[status] || statusConfig.inactive;
  const liveOccupancy = tripOccupancies[bus?._id] || trip?.occupancy || 'empty';


  return (
    <div
      onClick={onClick}
      className={`glass-card p-4 cursor-pointer transition-all duration-300 hover:border-primary-500/40 hover:shadow-glow-blue
        ${isSelected ? 'border-primary-500/60 shadow-glow-blue bg-primary-900/10' : ''}
      `}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary-600 to-indigo-600 flex items-center justify-center shadow-glow-blue">
            <FiTruck className="text-white" />
          </div>
          <div>
            <p className="font-semibold text-white text-sm">{bus?.busNumber || '—'}</p>
            <p className="text-gray-500 text-xs">{bus?.plateNumber || '—'}</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className={cfg.className}>{cfg.label}</span>
          {status === 'active' && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold uppercase tracking-wider ${occupancyConfig[liveOccupancy]?.color || occupancyConfig.empty.color}`}>
              {occupancyConfig[liveOccupancy]?.label}
            </span>
          )}
          {hasLive && (
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 live-dot" />
              <span className="text-xs text-emerald-400 font-medium">Live</span>
            </div>
          )}
        </div>
      </div>

      {/* Driver */}
      {bus?.driver && (
        <div className="flex items-center gap-2 text-xs text-gray-400 mb-2">
          <FiUser className="text-primary-400 flex-shrink-0" />
          <span className="truncate">{bus.driver?.name || bus.driver}</span>
        </div>
      )}

      {/* Route */}
      {bus?.assignedRoute && (
        <div className="flex items-center gap-2 text-xs text-gray-400 mb-2">
          <FiMapPin className="text-amber-400 flex-shrink-0" />
          <span className="truncate">{bus.assignedRoute?.name || bus.assignedRoute}</span>
        </div>
      )}

      {/* Live location */}
      {hasLive && (
        <div className="mt-3 pt-3 border-t border-white/5 grid grid-cols-2 gap-2">
          <div className="flex items-center gap-1.5 text-xs text-gray-400">
            <FiNavigation className="text-blue-400" />
            <span>{location.speed ?? 0} km/h</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-gray-400">
            <FiClock className="text-purple-400" />
            <span>
              {location.timestamp
                ? new Date(location.timestamp).toLocaleTimeString()
                : '—'}
            </span>
          </div>
          <div className="col-span-2 text-xs text-gray-500 font-mono">
            {location.lat?.toFixed(5)}, {location.lng?.toFixed(5)}
          </div>
        </div>
      )}

      {/* Trip info */}
      {trip && (
        <div className="mt-2 pt-2 border-t border-white/5">
          <p className="text-xs text-gray-500">
            Trip started: {trip.startTime ? new Date(trip.startTime).toLocaleTimeString() : '—'}
          </p>
        </div>
      )}
    </div>
  );
};

export default BusInfoCard;
