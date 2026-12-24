import { useEffect, useState } from 'react';
import { Eye, EyeOff, MapPin, ShieldCheck, UserCheck, X } from 'lucide-react';
import type { AuthUser } from '../types';

interface AuthModalProps {
  open: boolean;
  currentUser: AuthUser | null;
  isAdmin: boolean;
  adminBusy?: boolean;
  onClose: () => void;
  onUserLogin: (mobile: string, password: string) => Promise<void>;
  onUserRegister: (
    name: string,
    mobile: string,
    password: string,
    address?: string
  ) => Promise<void>;
  onUpdateUserAddress: (address: string) => Promise<void>;
  onUserLogout: () => void;
  onAdminPasswordLogin: (password: string) => Promise<void>;
  onAdminLogout: () => Promise<void>;
  onOpenAdmin: () => void;
}

export function AuthModal({
  open,
  currentUser,
  isAdmin,
  adminBusy = false,
  onClose,
  onUserLogin,
  onUserRegister,
  onUpdateUserAddress,
  onUserLogout,
  onAdminPasswordLogin,
  onAdminLogout,
  onOpenAdmin,
}: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register' | 'admin'>('login');
  const [loginMobile, setLoginMobile] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [regName, setRegName] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);
  const [adminPass, setAdminPass] = useState('');
  const [adminError, setAdminError] = useState('');
  const [userError, setUserError] = useState('');
  const [userBusy, setUserBusy] = useState(false);
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [showRegPass, setShowRegPass] = useState(false);
  const [showAdminPass, setShowAdminPass] = useState(false);

  useEffect(() => {
    if (!open || !currentUser) return;
    if (currentUser.address) {
      setEditAddress(currentUser.address);
      return;
    }
    try {
      const saved = localStorage.getItem(`awrshop_addr_${currentUser.mobile}`);
      setEditAddress(saved || '');
    } catch {
      setEditAddress('');
    }
  }, [open, currentUser]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md glass-surface rounded-3xl shadow-2xl overflow-hidden bg-surface fade-in">
        <div className="p-5 hero-gradient text-white flex items-center justify-between">
          <div>
            <h3 className="font-display text-2xl font-bold">Account</h3>
            <p className="text-xs text-white/80">
              Sign in, create an account, or access Admin
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Account Modal"
            className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Tabs: Login, Register, Admin */}
        <div className="grid grid-cols-3 border-b border-amber-900/10 bg-canvas/60 text-sm font-semibold">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setAdminError('');
              setUserError('');
            }}
            className={`py-3 transition cursor-pointer ${
              tab === 'login'
                ? 'text-tealDeep border-b-2 border-tealDeep'
                : 'text-muted hover:text-tealDeep'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setAdminError('');
              setUserError('');
            }}
            className={`py-3 transition cursor-pointer ${
              tab === 'register'
                ? 'text-tealDeep border-b-2 border-tealDeep'
                : 'text-muted hover:text-tealDeep'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('admin');
              setAdminError('');
              setUserError('');
            }}
            className={`py-3 transition cursor-pointer ${
              tab === 'admin'
                ? 'text-tealDeep border-b-2 border-tealDeep'
                : 'text-muted hover:text-tealDeep'
            }`}
          >
            Admin
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {tab === 'login' &&
            (currentUser || isAdmin ? (
              <div className="text-center space-y-3 py-4">
                <div className="w-12 h-12 mx-auto rounded-full bg-tealDeep/10 text-tealDeep flex items-center justify-center">
                  <UserCheck className="w-6 h-6" />
                </div>
                {currentUser && (
                  <div className="space-y-3">
                    <div>
                      <p className="text-sm text-tealDeep font-bold">
                        Logged in as {currentUser.name}
                      </p>
                      <p className="text-xs text-muted">{currentUser.mobile}</p>
                    </div>
                    <div className="text-left bg-canvas rounded-2xl p-3 border border-amber-900/10 space-y-2">
                      <label className="text-[11px] font-bold text-tealDeep flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-terracotta" />
                        Saved Delivery Address
                      </label>
                      <textarea
                        rows={2}
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        placeholder="House No., Street, Area, Landmark, Pincode"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-amber-900/15 text-xs focus:outline-none focus:border-tealDeep"
                      />
                      <button
                        type="button"
                        disabled={savingAddr}
                        onClick={async () => {
                          setSavingAddr(true);
                          try {
                            await onUpdateUserAddress(editAddress.trim());
                          } finally {
                            setSavingAddr(false);
                          }
                        }}
                        className="w-full py-2 rounded-xl btn-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {savingAddr ? 'Saving...' : 'Save Address'}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={onUserLogout}
                      className="px-5 py-2 rounded-xl bg-terracotta text-white text-xs font-semibold cursor-pointer"
                    >
                      Logout User
                    </button>
                  </div>
                )}
                {isAdmin && (
                  <div className="pt-2 space-y-2 border-t border-amber-900/10">
                    <p className="text-xs font-bold text-sage">
                      Admin Session Active
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAdmin();
                        }}
                        className="px-4 py-2 rounded-xl btn-primary text-white text-xs font-semibold cursor-pointer"
                      >
                        Admin Dashboard
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onAdminLogout();
                          onClose();
                        }}
                        className="px-4 py-2 rounded-xl bg-terracotta text-white text-xs font-semibold cursor-pointer"
                      >
                        Logout Admin
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <form
                autoComplete="on"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setUserError('');
                  setUserBusy(true);
                  try {
                    await onUserLogin(loginMobile, loginPass);
                    setLoginPass('');
                  } catch (err) {
                    setUserError(
                      err instanceof Error
                        ? err.message
                        : 'Could not sign in. Please try again.'
                    );
                  } finally {
                    setUserBusy(false);
                  }
                }}
                className="space-y-3"
              >
                <input
                  required
                  name="tel"
                  autoComplete="tel"
                  value={loginMobile}
                  onChange={(e) => setLoginMobile(e.target.value)}
                  placeholder="Mobile Number"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm focus:outline-none focus:border-tealDeep"
                />
                <div className="relative">
                  <input
                    type={showLoginPass ? 'text' : 'password'}
                    required
                    name="current-password"
                    autoComplete="current-password"
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="Password"
                    className="w-full px-3.5 py-2.5 pr-11 rounded-xl bg-canvas border border-amber-900/15 text-sm focus:outline-none focus:border-tealDeep"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPass((v) => !v)}
                    aria-label={showLoginPass ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-tealDeep cursor-pointer"
                  >
                    {showLoginPass ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {userError && (
                  <p className="text-xs font-semibold text-terracotta bg-red-50 rounded-xl p-2.5 leading-relaxed break-words">
                    {userError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={userBusy}
                  className="w-full py-2.5 rounded-xl btn-primary text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {userBusy ? 'Signing in...' : 'Login'}
                </button>
              </form>
            ))}

          {tab === 'register' && (
            <form
              autoComplete="on"
              onSubmit={async (e) => {
                e.preventDefault();
                setUserError('');
                setUserBusy(true);
                try {
                  await onUserRegister(
                    regName,
                    regMobile,
                    regPass,
                    regAddress.trim()
                  );
                  setRegPass('');
                  setRegAddress('');
                } catch (err) {
                  setUserError(
                    err instanceof Error
                      ? err.message
                      : 'Could not create account. Please try again.'
                  );
                } finally {
                  setUserBusy(false);
                }
              }}
              className="space-y-3"
            >
              <input
                required
                name="name"
                autoComplete="name"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Full Name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm focus:outline-none focus:border-tealDeep"
              />
              <input
                required
                name="tel"
                autoComplete="tel"
                value={regMobile}
                onChange={(e) => setRegMobile(e.target.value)}
                placeholder="Mobile Number"
                className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm focus:outline-none focus:border-tealDeep"
              />
              <div className="relative">
                <input
                  type={showRegPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  name="new-password"
                  autoComplete="new-password"
                  value={regPass}
                  onChange={(e) => setRegPass(e.target.value)}
                  placeholder="Create Password (min 6 characters)"
                  className="w-full px-3.5 py-2.5 pr-11 rounded-xl bg-canvas border border-amber-900/15 text-sm focus:outline-none focus:border-tealDeep"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPass((v) => !v)}
                  aria-label={showRegPass ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-tealDeep cursor-pointer"
                >
                  {showRegPass ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <textarea
                rows={2}
                name="street-address"
                autoComplete="street-address"
                value={regAddress}
                onChange={(e) => setRegAddress(e.target.value)}
                placeholder="Delivery Address (optional, saved for faster checkout)"
                className="w-full px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm focus:outline-none focus:border-tealDeep"
              />
              {userError && (
                <p className="text-xs font-semibold text-terracotta bg-red-50 rounded-xl p-2.5 leading-relaxed break-words">
                  {userError}
                </p>
              )}
              <button
                type="submit"
                disabled={userBusy}
                className="w-full py-2.5 rounded-xl btn-primary text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {userBusy ? 'Creating account...' : 'Create Account'}
              </button>
            </form>
          )}

          {tab === 'admin' &&
            (isAdmin ? (
              <div className="text-center space-y-3 py-4">
                <div className="w-12 h-12 mx-auto rounded-full bg-sage/15 text-sage flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-sage">
                  Admin Session Active
                </p>
                <p className="text-[11px] text-muted">
                  All edits automatically sync across every mobile and desktop.
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                    className="px-4 py-2 rounded-xl btn-primary text-white text-xs font-semibold cursor-pointer"
                  >
                    Open Admin Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onAdminLogout();
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-terracotta text-white text-xs font-semibold cursor-pointer"
                  >
                    Logout Admin
                  </button>
                </div>
              </div>
            ) : (
              <form
                autoComplete="off"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAdminError('');
                  try {
                    await onAdminPasswordLogin(adminPass);
                    setAdminPass('');
                  } catch (err) {
                    setAdminError(
                      err instanceof Error
                        ? err.message
                        : 'Invalid admin password.'
                    );
                  }
                }}
                className="space-y-3"
              >
                <div className="relative">
                  <input
                    type={showAdminPass ? 'text' : 'password'}
                    required
                    autoComplete="off"
                    value={adminPass}
                    onChange={(e) => setAdminPass(e.target.value)}
                    placeholder="Enter Admin Password"
                    className="w-full px-3.5 py-2.5 pr-11 rounded-xl bg-canvas border border-amber-900/15 text-sm focus:outline-none focus:border-tealDeep"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPass((v) => !v)}
                    aria-label={showAdminPass ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-tealDeep cursor-pointer"
                  >
                    {showAdminPass ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {adminError && (
                  <p className="text-xs font-semibold text-terracotta bg-red-50 rounded-xl p-2.5 leading-relaxed break-words">
                    {adminError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={adminBusy}
                  className="w-full py-2.5 rounded-xl btn-accent text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {adminBusy ? 'Unlocking...' : 'Open Admin Dashboard'}
                </button>
              </form>
            ))}
        </div>
      </div>
    </div>
  );
}
