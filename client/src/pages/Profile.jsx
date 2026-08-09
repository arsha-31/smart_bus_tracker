import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../services/api';
import Navbar from '../components/Navbar';
import toast from 'react-hot-toast';
import { FiUser, FiPhone, FiLock, FiSave, FiEye, FiEyeOff, FiArrowLeft } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';

const roleConfig = {
  admin:   { label: 'Admin',   color: 'text-purple-400',  bg: 'bg-purple-900/30 border-purple-500/30'  },
  driver:  { label: 'Driver',  color: 'text-blue-400',    bg: 'bg-blue-900/30 border-blue-500/30'      },
  student: { label: 'Student', color: 'text-emerald-400', bg: 'bg-emerald-900/30 border-emerald-500/30'},
};

const Field = ({ label, icon: Icon, children }) => (
  <div>
    <label className="block text-sm font-medium text-gray-300 mb-1.5 flex items-center gap-2">
      <Icon size={14} className="text-gray-500" /> {label}
    </label>
    {children}
  </div>
);

const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const roleBack = { admin: '/admin', driver: '/driver', student: '/student' };

  const [infoForm, setInfoForm] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [pwdForm,  setPwdForm]  = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPwd, setShowPwd]   = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);
  const [savingPwd,  setSavingPwd]  = useState(false);

  const cfg = roleConfig[user?.role] || roleConfig.student;

  /* ─── Save profile info ─── */
  const handleSaveInfo = async (e) => {
    e.preventDefault();
    if (!infoForm.name.trim()) return toast.error('Name is required');
    setSavingInfo(true);
    try {
      const res = await authAPI.updateProfile({ name: infoForm.name.trim(), phone: infoForm.phone.trim() });
      updateUser(res.data.data);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(err?.message || 'Update failed');
    } finally {
      setSavingInfo(false);
    }
  };

  /* ─── Change password ─── */
  const handleChangePwd = async (e) => {
    e.preventDefault();
    if (pwdForm.newPassword.length < 6) return toast.error('New password must be at least 6 characters');
    if (pwdForm.newPassword !== pwdForm.confirmPassword) return toast.error('Passwords do not match');
    setSavingPwd(true);
    try {
      await authAPI.updateProfile({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      toast.success('Password changed!');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err?.message || 'Password change failed');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark-900 flex flex-col">
      <Navbar />
      <main className="page-container flex-1 max-w-2xl">
        {/* Back */}
        <button
          onClick={() => navigate(roleBack[user?.role] || '/student')}
          className="flex items-center gap-2 text-gray-400 hover:text-white text-sm mb-6 transition-colors group"
        >
          <FiArrowLeft className="group-hover:-translate-x-1 transition-transform" />
          Back to Dashboard
        </button>

        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-600 to-indigo-600 flex items-center justify-center shadow-glow-blue text-2xl">
            <FiUser className="text-white text-2xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">{user?.name}</h1>
            <div className="flex items-center gap-2 mt-1">
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border ${cfg.bg} ${cfg.color}`}>
                {cfg.label}
              </span>
              <span className="text-gray-500 text-sm">{user?.email}</span>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* ─── Profile Info ─── */}
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-white mb-5 flex items-center gap-2">
              <FiUser className="text-primary-400" /> Personal Information
            </h2>
            <form onSubmit={handleSaveInfo} className="space-y-4">
              <Field label="Full Name" icon={FiUser}>
                <input
                  className="input-field"
                  placeholder="Your full name"
                  value={infoForm.name}
                  required
                  onChange={e => setInfoForm({ ...infoForm, name: e.target.value })}
                />
              </Field>
              <Field label="Phone Number" icon={FiPhone}>
                <input
                  className="input-field"
                  placeholder="e.g. +91 98765 43210"
                  value={infoForm.phone}
                  onChange={e => setInfoForm({ ...infoForm, phone: e.target.value })}
                />
              </Field>
              <div className="pt-1">
                <button
                  type="submit"
                  disabled={savingInfo}
                  className="btn-primary flex items-center gap-2 text-sm py-2.5"
                >
                  {savingInfo
                    ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    : <FiSave size={14} />
                  }
                  Save Changes
                </button>
              </div>
            </form>
          </div>

          {/* ─── Change Password ─── */}
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-white mb-5 flex items-center gap-2">
              <FiLock className="text-amber-400" /> Change Password
            </h2>
            <form onSubmit={handleChangePwd} className="space-y-4">
              <Field label="Current Password" icon={FiLock}>
                <div className="relative">
                  <input
                    className="input-field pr-10"
                    type={showPwd ? 'text' : 'password'}
                    placeholder="Enter current password"
                    value={pwdForm.currentPassword}
                    required
                    onChange={e => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                  />
                  <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                    {showPwd ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>
              </Field>
              <Field label="New Password" icon={FiLock}>
                <input
                  className="input-field"
                  type={showPwd ? 'text' : 'password'}
                  placeholder="Min. 6 characters"
                  value={pwdForm.newPassword}
                  required
                  minLength={6}
                  onChange={e => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                />
              </Field>
              <Field label="Confirm New Password" icon={FiLock}>
                <input
                  className="input-field"
                  type={showPwd ? 'text' : 'password'}
                  placeholder="Repeat new password"
                  value={pwdForm.confirmPassword}
                  required
                  onChange={e => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                />
              </Field>
              <div className="pt-1">
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="btn-secondary flex items-center gap-2 text-sm py-2.5"
                >
                  {savingPwd
                    ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    : <FiLock size={14} />
                  }
                  Update Password
                </button>
              </div>
            </form>
          </div>

          {/* ─── Account Info (read-only) ─── */}
          <div className="glass-card p-6">
            <h2 className="text-sm font-medium text-gray-400 mb-4 uppercase tracking-wide">Account Info</h2>
            <div className="grid grid-cols-2 gap-4 text-sm">
              {[
                { label: 'Email',   val: user?.email },
                { label: 'Role',    val: cfg.label   },
                { label: 'Status',  val: user?.isActive ? 'Active' : 'Inactive' },
                { label: 'User ID', val: user?._id?.slice(-8).toUpperCase() },
              ].map(({ label, val }) => (
                <div key={label} className="bg-white/5 rounded-xl p-3">
                  <p className="text-gray-500 text-xs mb-0.5">{label}</p>
                  <p className="text-white font-medium truncate">{val || '—'}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ProfilePage;
