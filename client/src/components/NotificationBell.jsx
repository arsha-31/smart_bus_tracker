import { useState, useEffect, useRef } from 'react';
import { useSocket } from '../context/SocketContext';
import { FiBell, FiX } from 'react-icons/fi';

const MAX_NOTIFICATIONS = 20;

const NotificationBell = () => {
  const { socket } = useSocket();
  const [items,    setItems]    = useState([]);
  const [open,     setOpen]     = useState(false);
  const [unread,   setUnread]   = useState(0);
  const panelRef = useRef(null);

  /* Listen to trip events from socket */
  useEffect(() => {
    if (!socket) return;

    const push = (entry) => {
      setItems(prev => [entry, ...prev].slice(0, MAX_NOTIFICATIONS));
      setUnread(n => n + 1);
    };

    const onTripStart = (data) =>
      push({ id: Date.now(), type: 'start', msg: `Trip started — Bus ${data.busId?.slice(-4) || ''}`, time: new Date() });

    const onTripEnd = (data) =>
      push({ id: Date.now(), type: 'end', msg: `Trip ended — Bus ${data.busId?.slice(-4) || ''}`, time: new Date() });

    const onLocation = (data) => {
      // Only push intermittent location pings (every ~30 s worth) to avoid flooding
      const key = `loc-${data.busId}`;
      const last = sessionStorage.getItem(key);
      if (!last || Date.now() - Number(last) > 30_000) {
        sessionStorage.setItem(key, String(Date.now()));
        push({ id: Date.now(), type: 'location', msg: `Bus ${data.busId?.slice(-4) || ''} shared location`, time: new Date() });
      }
    };

    socket.on('trip:start',         onTripStart);
    socket.on('trip:end',           onTripEnd);
    socket.on('location:broadcast', onLocation);

    return () => {
      socket.off('trip:start',         onTripStart);
      socket.off('trip:end',           onTripEnd);
      socket.off('location:broadcast', onLocation);
    };
  }, [socket]);

  /* Close panel on outside click */
  useEffect(() => {
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleOpen = () => {
    setOpen(o => !o);
    setUnread(0);
  };

  const clearAll = () => setItems([]);

  const typeStyle = {
    start:    'bg-emerald-500',
    end:      'bg-red-500',
    location: 'bg-blue-500',
  };

  const typeIcon = {
    start:    '▶',
    end:      '⏹',
    location: '📍',
  };

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell button */}
      <button
        onClick={handleOpen}
        className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 transition-all duration-200"
        title="Notifications"
      >
        <FiBell className="text-gray-300" size={16} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute right-0 top-11 w-80 glass-card shadow-card border border-white/10 z-50 animate-slide-up overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <span className="text-sm font-semibold text-white">Live Notifications</span>
            <div className="flex items-center gap-2">
              {items.length > 0 && (
                <button onClick={clearAll} className="text-xs text-gray-500 hover:text-gray-300 transition-colors">
                  Clear all
                </button>
              )}
              <button onClick={() => setOpen(false)} className="text-gray-500 hover:text-white transition-colors">
                <FiX size={15} />
              </button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
            {items.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <div className="text-2xl mb-2">🔔</div>
                <p className="text-gray-500 text-sm">No notifications yet</p>
                <p className="text-gray-600 text-xs mt-1">Trip & location events appear here</p>
              </div>
            ) : (
              items.map(item => (
                <div key={item.id} className="flex items-start gap-3 px-4 py-3 hover:bg-white/5 transition-colors">
                  <span className={`mt-0.5 w-5 h-5 rounded-full ${typeStyle[item.type]} flex items-center justify-center text-[10px] text-white flex-shrink-0`}>
                    {typeIcon[item.type]}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-gray-300 text-sm leading-snug">{item.msg}</p>
                    <p className="text-gray-600 text-xs mt-0.5">
                      {item.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
