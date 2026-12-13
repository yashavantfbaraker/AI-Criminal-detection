import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ActionButton, Panel, TextInput } from '../components/ui/Primitives';

export function LoginPage() {
  const { bootstrapStatus, refreshBootstrap, setSession } = useAuth();
  const navigate = useNavigate();

  // First-run claim state
  const [claimEmail, setClaimEmail] = useState('commander.admin@netragraph.gov');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirm, setClaimConfirm] = useState('');

  // Standard login + 2FA state
  const [email, setEmail] = useState('commander.admin@netragraph.gov');
  const [password, setPassword] = useState('');
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [sandboxCodeHint, setSandboxCodeHint] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isClaimed = bootstrapStatus?.claimed ?? true;

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (claimPassword.length < 8) {
      setError('Administrator passcode must be at least 8 characters.');
      return;
    }
    if (claimPassword !== claimConfirm) {
      setError('Passcodes do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/claim-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: claimEmail, password: claimPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Initialization failed');
      await refreshBootstrap();
      setEmail(data.adminEmail);
      setPassword(claimPassword);
      setClaimPassword('');
      setClaimConfirm('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Initialization failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');
      setChallengeId(data.challengeId);
      setSandboxCodeHint(data.sandboxVerificationCode || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId, code: otpCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      setSession(data.token, data.user, data.user.role === 'Admin');
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : '2FA verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Briefing */}
        <div className="lg:col-span-6 flex flex-col justify-between p-6 border border-slate-800/80 rounded-lg bg-[#0D1526]">
          <div className="space-y-4">
            <div className="text-sm font-semibold text-blue-400">NetraGraph Intelligence Platform</div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
              Criminal Network Analysis & Investigative Decision Support
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Authorized access for law-enforcement analysts, investigators, and supervising officers. All entities, FIRs, CDR dumps, and financial ledgers in this workspace are synthetic training records.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800/80 space-y-3 text-xs text-slate-400">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>Role-based access control (Admin, Senior Officer, Investigator, Analyst, Viewer) with field-level victim PII masking.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <span>Every profile view, unmask action, and PDF export writes to an immutable SHA-256 audit ledger.</span>
            </div>
          </div>
        </div>

        {/* Right Auth Panel */}
        <Panel className="lg:col-span-6 p-6 flex flex-col justify-center">
          {!isClaimed ? (
            <form onSubmit={handleClaimAdmin} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-50">Initialize Command Center Access</h2>
                <p className="mt-1 text-xs text-slate-400">
                  First-run setup: create an administrator passcode (stored with scrypt on the server) to unlock all role accounts.
                </p>
              </div>
              {error && (
                <div className="p-3 rounded-md bg-red-950/60 border border-red-800/80 text-xs text-red-200">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Command Administrator Email</label>
                <TextInput
                  type="email"
                  value={claimEmail}
                  onChange={(e) => setClaimEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Set Passcode (8+ characters)</label>
                <TextInput
                  type="password"
                  value={claimPassword}
                  onChange={(e) => setClaimPassword(e.target.value)}
                  placeholder="Enter strong passcode"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Confirm Passcode</label>
                <TextInput
                  type="password"
                  value={claimConfirm}
                  onChange={(e) => setClaimConfirm(e.target.value)}
                  placeholder="Re-enter passcode"
                  required
                />
              </div>
              <ActionButton type="submit" variant="primary" className="w-full" disabled={loading}>
                {loading ? 'Initializing...' : 'Initialize & Continue to Sign In'}
              </ActionButton>
            </form>
          ) : !challengeId ? (
            <form onSubmit={handleLoginStep1} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-50">Officer Sign In</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Select an authorized role credential or enter your unit email and passcode.
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-md bg-red-950/60 border border-red-800/80 text-xs text-red-200">
                  {error}
                </div>
              )}

              {bootstrapStatus?.availableRoles && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Select Role Account</label>
                  <select
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#0B1120] border border-slate-800 rounded-md px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    {bootstrapStatus.availableRoles.map((r) => (
                      <option key={r.email} value={r.email}>
                        {r.role} — {r.name} ({r.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Official Email</label>
                <TextInput
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-300">Passcode</label>
                  <Link to="/forgot-password" className="text-xs text-blue-400 hover:text-blue-300">
                    Forgot passcode?
                  </Link>
                </div>
                <TextInput
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter unit passcode"
                  required
                />
              </div>

              <ActionButton type="submit" variant="primary" className="w-full" disabled={loading}>
                {loading ? 'Verifying...' : 'Continue to 2FA Verification'}
              </ActionButton>
            </form>
          ) : (
            <form onSubmit={handleVerify2FA} className="space-y-4">
              <div className="flex items-center gap-2 text-blue-400 text-xs font-medium">
                <KeyRound className="w-4 h-4" />
                Two-Factor Authentication Required
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-50">Enter 6-Digit Security Code</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Enter the hardware token or authenticator code for {email}.
                </p>
              </div>

              {sandboxCodeHint && (
                <div className="p-3 rounded-md bg-slate-900 border border-slate-700 text-xs text-slate-300 flex items-center justify-between">
                  <span>Sandbox Authenticator Token:</span>
                  <button
                    type="button"
                    onClick={() => setOtpCode(sandboxCodeHint)}
                    className="font-mono font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
                  >
                    {sandboxCodeHint} (Click to fill)
                  </button>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-md bg-red-950/60 border border-red-800/80 text-xs text-red-200">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">6-Digit OTP</label>
                <TextInput
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="000000"
                  maxLength={6}
                  className="font-mono tracking-widest text-center text-base"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <ActionButton
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setChallengeId(null);
                    setOtpCode('');
                    setError('');
                  }}
                >
                  Back
                </ActionButton>
                <ActionButton type="submit" variant="primary" className="flex-1" disabled={loading}>
                  {loading ? 'Signing In...' : 'Verify & Open Command Center'}
                </ActionButton>
              </div>
            </form>
          )}
        </Panel>
      </div>
    </div>
  );
}
