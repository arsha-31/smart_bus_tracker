import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { FiTruck, FiLogOut, FiUser, FiMenu, FiX } from 'react-icons/fi';
import { useState } from 'react';
import NotificationBell from './NotificationBell';


const roleConfig = {
  admin:   { label: 'Admin',   color: 'text-purple-400',  bg: 'bg-purple-900/40 border-purple-500/30',  path: '/admin'  },
  driver:  { label: 'Driver',  color: 'text-blue-400',    bg: 'bg-blue-900/40 border-blue-500/30',      path: '/driver' },
  student: { label: 'Student', color: 'text-emerald-400', bg: 'bg-emerald-900/40 border-emerald-500/30', path: '/student'},
};

const Navbar = () => {
  const { user, logout, isAdmin, isDriver, isStudent } = useAuth();
  const { connected } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const role   = user?.role || 'student';
  const config = roleConfig[role];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinks = [
    isAdmin   && { label: 'Dashboard', to: '/admin'          },
    isAdmin   && { label: 'Buses',     to: '/admin/buses'    },
    isAdmin   && { label: 'Routes',    to: '/admin/routes'   },
    isAdmin   && { label: 'Trips',     to: '/admin/trips'    },
    isDriver  && { label: 'Dashboard', to: '/driver'         },
    isStudent && { label: 'Track Bus', to: '/student'        },
  ].filter(Boolean);

  return (
    <nav className="sticky top-0 z-40 bg-dark-800/90 backdrop-blur-xl border-b border-white/10 shadow-card">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to={config.path} className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-600 to-indigo-600 flex items-center justify-center shadow-glow-blue group-hover:scale-105 transition-transform">
              <FiTruck className="text-white text-lg" />
            </div>
            <span className="text-lg font-bold text-white">
              Bus<span className="text-gradient">Tracker</span>
            </span>
          </Link>

          {/* Desktop Nav Links */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200
                  ${location.pathname === link.to
                    ? 'bg-primary-600/20 text-primary-400'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Right side */}
          <div className="flex items-center gap-3">
            {/* Connection status */}
            <div className="hidden sm:flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-400 live-dot' : 'bg-red-400'}`} />
              <span className="text-xs text-gray-500">{connected ? 'Live' : 'Offline'}</span>
            </div>

            {/* Notification bell — admin only */}
            {isAdmin && <NotificationBell />}

            {/* Role badge */}
            <span className={`hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border ${config.bg} ${config.color}`}>
              {config.label}
            </span>


            {/* User info — links to profile */}
            <Link to="/profile" className="flex items-center gap-2 hover:opacity-80 transition-opacity" title="Edit Profile">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-600 to-indigo-600 flex items-center justify-center">
                <FiUser className="text-white text-sm" />
              </div>
              <span className="hidden sm:block text-sm font-medium text-gray-300 max-w-[120px] truncate">
                {user?.name}
              </span>
            </Link>

            {/* Logout */}
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-900/20 transition-all duration-200 text-sm"
              title="Logout"
            >
              <FiLogOut />
              <span className="hidden sm:block">Logout</span>
            </button>

            {/* Mobile menu toggle */}
            <button
              className="md:hidden text-gray-400 hover:text-white p-1"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <FiX size={20} /> : <FiMenu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        {menuOpen && (
          <div className="md:hidden py-3 border-t border-white/5 animate-fade-in">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMenuOpen(false)}
                className={`block px-4 py-2.5 rounded-lg text-sm font-medium mb-1 transition-all
                  ${location.pathname === link.to
                    ? 'bg-primary-600/20 text-primary-400'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
