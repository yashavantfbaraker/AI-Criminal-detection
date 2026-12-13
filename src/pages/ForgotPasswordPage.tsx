import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ActionButton, Panel, TextInput } from '../components/ui/Primitives';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      setMessage(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-6">
      <Panel className="w-full max-w-md p-6 space-y-5">
        <div>
          <Link to="/login" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Sign In
          </Link>
          <h1 className="mt-3 text-xl font-semibold text-slate-50">Passcode Recovery Request</h1>
          <p className="mt-1 text-xs text-slate-400">
            Submit your official department email to log a verified reset ticket with your Unit Security Officer.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-red-950/60 border border-red-800/80 text-xs text-red-200">{error}</div>
        )}
        {message && (
          <div className="p-3 rounded-md bg-emerald-950/50 border border-emerald-800/70 text-xs text-emerald-200">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Official Email</label>
            <TextInput
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="officer@netragraph.gov"
              required
            />
          </div>
          <ActionButton type="submit" variant="primary" className="w-full">
            Submit Reset Ticket
          </ActionButton>
        </form>
      </Panel>
    </div>
  );
}
