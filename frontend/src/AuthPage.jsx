// AuthPage.jsx — Login + Register screens
import React, { useState } from 'react';
import { useAuth } from './AuthContext';
import { Sprout, Eye, EyeOff, LogIn, UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react';

const API = 'http://localhost:8000';

export default function AuthPage() {
  const { login } = useAuth();
  const [mode,    setMode]    = useState('login');  // 'login' | 'register'
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  const [showPw,  setShowPw]  = useState(false);

  // Form fields
  const [username,  setUsername]  = useState('');
  const [password,  setPassword]  = useState('');
  const [email,     setEmail]     = useState('');
  const [fullName,  setFullName]  = useState('');
  const [role,      setRole]      = useState('farmer');

  const reset = () => { setError(''); setUsername(''); setPassword(''); setEmail(''); setFullName(''); };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const body = new URLSearchParams({ username, password });
      const r = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail || 'Login failed');
      login(data.access_token, data.user);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
    setLoading(true);
    try {
      const r = await fetch(`${API}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, full_name: fullName, password, role }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail || 'Registration failed');
      login(data.access_token, data.user);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  return (
    <div className="auth-shell">
      {/* Left decorative panel */}
      <div className="auth-hero">
        <div className="auth-hero-inner">
          <div className="auth-logo">
            <Sprout size={32} color="white" />
          </div>
          <h1 className="auth-hero-title">AgriPulse Pro</h1>
          <p className="auth-hero-sub">Smart Farming Intelligence Platform</p>
          <div className="auth-features">
            {[
              'Real-time yield prediction engine',
              'AI-powered market demand analysis',
              'Recursive global yield calculator',
              'Smart farmer incentive programme',
            ].map((f, i) => (
              <div key={i} className="auth-feature-item">
                <CheckCircle2 size={15} color="var(--emerald)" style={{ flexShrink: 0 }} />
                <span>{f}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: form panel */}
      <div className="auth-form-panel">
        <div className="auth-form-box">
          {/* Tab switcher */}
          <div className="auth-tabs">
            <button
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => { setMode('login'); reset(); }}
            >
              <LogIn size={15} /> Sign In
            </button>
            <button
              className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
              onClick={() => { setMode('register'); reset(); }}
            >
              <UserPlus size={15} /> Create Account
            </button>
          </div>

          {/* Title */}
          <div className="auth-title">
            {mode === 'login' ? 'Welcome back' : 'Get started free'}
          </div>
          <div className="auth-subtitle">
            {mode === 'login'
              ? 'Sign in to access your AgriPulse dashboard'
              : 'Create your account to start using AgriPulse'}
          </div>

          {/* Error banner */}
          {error && (
            <div className="auth-error">
              <AlertCircle size={15} /> {error}
            </div>
          )}

          {/* ── LOGIN FORM ── */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="auth-fields">
              <div className="field">
                <label>Username</label>
                <input
                  value={username} onChange={e => setUsername(e.target.value)}
                  required autoFocus placeholder="your_username"
                />
              </div>
              <div className="field">
                <label>Password</label>
                <div className="pw-wrap">
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={password} onChange={e => setPassword(e.target.value)}
                    required placeholder="••••••••"
                  />
                  <button type="button" className="pw-eye" onClick={() => setShowPw(p => !p)}>
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <button type="submit" className="auth-submit-btn" disabled={loading}>
                {loading ? <span className="spinner" style={{ borderTopColor: '#021812' }} /> : <><LogIn size={17} /> Sign In</>}
              </button>
              <p className="auth-switch">
                Don't have an account?{' '}
                <button type="button" onClick={() => { setMode('register'); reset(); }}>Create one →</button>
              </p>
            </form>
          )}

          {/* ── REGISTER FORM ── */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="auth-fields">
              <div className="form-grid-2">
                <div className="field">
                  <label>Full Name</label>
                  <input value={fullName} onChange={e => setFullName(e.target.value)} required placeholder="Ramesh Kumar" />
                </div>
                <div className="field">
                  <label>Username</label>
                  <input value={username} onChange={e => setUsername(e.target.value)} required placeholder="ramesh123" autoFocus />
                </div>
                <div className="field span-2">
                  <label>Email Address</label>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@email.com" />
                </div>
                <div className="field span-2">
                  <label>Password</label>
                  <div className="pw-wrap">
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={password} onChange={e => setPassword(e.target.value)}
                      required placeholder="Min. 6 characters"
                    />
                    <button type="button" className="pw-eye" onClick={() => setShowPw(p => !p)}>
                      {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div className="field span-2">
                  <label>Role</label>
                  <select value={role} onChange={e => setRole(e.target.value)}>
                    <option value="farmer">🌾 Farmer</option>
                    <option value="analyst">📊 Agricultural Analyst</option>
                    <option value="admin">🔐 Administrator</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="auth-submit-btn" disabled={loading}>
                {loading ? <span className="spinner" style={{ borderTopColor: '#021812' }} /> : <><UserPlus size={17} /> Create Account</>}
              </button>
              <p className="auth-switch">
                Already have an account?{' '}
                <button type="button" onClick={() => { setMode('login'); reset(); }}>Sign in →</button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
