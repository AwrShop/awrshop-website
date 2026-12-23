import { useState } from 'react';
import { ShieldCheck, UserCheck, X } from 'lucide-react';
import type { AuthUser } from '../types';

interface AuthModalProps {
  open: boolean;
  currentUser: AuthUser | null;
  isAdmin: boolean;
  hasAdminPassword: boolean;
  onClose: () => void;
  onUserLogin: (mobile: string, password: string) => Promise<void>;
  onUserRegister: (name: string, mobile: string, password: string) => Promise<void>;
  onUserLogout: () => void;
  onAdminLogin: (password: string) => Promise<void>;
  onAdminSetup: (password: string) => Promise<void>;
  onAdminLogout: () => void;
  onOpenAdmin: () => void;
}

export function AuthModal({
  open,
  currentUser,
  isAdmin,
  hasAdminPassword,
  onClose,
  onUserLogin,
  onUserRegister,
  onUserLogout,
  onAdminLogin,
  onAdminSetup,
  onAdminLogout,
  onOpenAdmin,
}: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register' | 'admin'>('login');
  const [loginMobile, setLoginMobile] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [regName, setRegName] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regPass, setRegPass] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [adminConfirm, setAdminConfirm] = useState('');
  const [setupError, setSetupError] = useState('');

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
              setSetupError('');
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
              setSetupError('');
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
              setSetupError('');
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
                  <div className="space-y-2">
                    <p className="text-sm text-tealDeep font-bold">
                      Logged in as {currentUser.name}
                    </p>
                    <p className="text-xs text-muted">{currentUser.mobile}</p>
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
                        onClick={() => {
                          onAdminLogout();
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
                  await onUserLogin(loginMobile, loginPass);
                  setLoginPass('');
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
                <input
                  type="password"
                  required
                  name="current-password"
                  autoComplete="current-password"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm focus:outline-none focus:border-tealDeep"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl btn-primary text-white text-sm font-semibold cursor-pointer"
                >
                  Login
                </button>
              </form>
            ))}

          {tab === 'register' && (
            <form
              autoComplete="on"
              onSubmit={async (e) => {
                e.preventDefault();
                await onUserRegister(regName, regMobile, regPass);
                setRegPass('');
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
              <input
                type="password"
                required
                name="new-password"
                autoComplete="new-password"
                value={regPass}
                onChange={(e) => setRegPass(e.target.value)}
                placeholder="Create Password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm focus:outline-none focus:border-tealDeep"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl btn-primary text-white text-sm font-semibold cursor-pointer"
              >
                Create Account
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
                <div className="flex items-center justify-center gap-2">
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
                    onClick={() => {
                      onAdminLogout();
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-terracotta text-white text-xs font-semibold cursor-pointer"
                  >
                    Logout Admin
                  </button>
                </div>
              </div>
            ) : !hasAdminPassword ? (
              <form
                autoComplete="off"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSetupError('');
                  if (adminPass.length < 6) {
                    setSetupError('Use at least 6 characters.');
                    return;
                  }
                  if (adminPass !== adminConfirm) {
                    setSetupError('Passwords do not match.');
                    return;
                  }
                  await onAdminSetup(adminPass);
                  setAdminPass('');
                  setAdminConfirm('');
                }}
                className="space-y-3"
              >
                <p className="text-xs font-semibold text-tealDeep">
                  First-time setup: create your private admin password
                </p>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={adminPass}
                  onChange={(e) => setAdminPass(e.target.value)}
                  placeholder="Create Admin Password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm focus:outline-none focus:border-tealDeep"
                />
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={adminConfirm}
                  onChange={(e) => setAdminConfirm(e.target.value)}
                  placeholder="Confirm Admin Password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm focus:outline-none focus:border-tealDeep"
                />
                {setupError && (
                  <p className="text-xs font-semibold text-terracotta">
                    {setupError}
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl btn-accent text-white text-sm font-semibold cursor-pointer"
                >
                  Save &amp; Open Admin Dashboard
                </button>
              </form>
            ) : (
              <form
                autoComplete="off"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onAdminLogin(adminPass);
                  setAdminPass('');
                }}
                className="space-y-3"
              >
                <input
                  type="password"
                  required
                  autoComplete="off"
                  value={adminPass}
                  onChange={(e) => setAdminPass(e.target.value)}
                  placeholder="Enter Admin Password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm focus:outline-none focus:border-tealDeep"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl btn-accent text-white text-sm font-semibold cursor-pointer"
                >
                  Open Admin Dashboard
                </button>
              </form>
            ))}
        </div>
      </div>
    </div>
  );
}
