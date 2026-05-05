import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  BarChart2, Users, Leaf, CloudRain, ShieldAlert,
  TrendingUp, Gift, Globe, Activity, CheckCircle2,
  XCircle, X, RefreshCw, Sprout, LogOut
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Cell, PieChart, Pie, Legend
} from 'recharts';
import { useAuth } from './AuthContext';

const API = 'http://localhost:8000/api';

// Defer chart rendering by one rAF tick so ResponsiveContainer
// gets a real measured parent size and avoids the -1x-1 warning.
function useChartReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setReady(true)); return () => cancelAnimationFrame(id); }, []);
  return ready;
}

// ── Toast System ──────────────────────────────────────────────
let _setToasts = null;
function pushToast(type, title, msg) {
  if (!_setToasts) return;
  const id = Date.now();
  _setToasts(prev => [...prev, { id, type, title, msg }]);
  setTimeout(() => _setToasts(prev => prev.filter(t => t.id !== id)), 4500);
}

function ToastStack() {
  const [toasts, setToasts] = useState([]);
  _setToasts = setToasts;
  return (
    <div className="toast-stack">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          <div className="toast-icon">
            {t.type === 'success'
              ? <CheckCircle2 size={18} color="var(--emerald)" />
              : <XCircle size={18} color="var(--red)" />}
          </div>
          <div>
            <div className="toast-title">{t.title}</div>
            {t.msg && <div className="toast-msg">{t.msg}</div>}
          </div>
          <button
            onClick={() => setToasts(p => p.filter(x => x.id !== t.id))}
            style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-2)', padding: '0 0 0 8px' }}
          ><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}

// ── Convenience fetch (with JWT) ─────────────────────────────
async function apiFetch(url, opts = {}, token = null) {
  const headers = { ...opts.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (opts.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const res = await fetch(url, { ...opts, headers });
  const data = await res.json();
  if (res.status === 401) { throw new Error('Session expired — please log in again'); }
  if (!res.ok) throw new Error(data.detail || 'Request failed');
  return data;
}

// ── Custom hook ───────────────────────────────────────────────
function useApi() {
  const [loading, setLoading] = useState(false);
  const { token, logout } = useAuth();
  const run = useCallback(async (fn) => {
    setLoading(true);
    try {
      const r = await fn(token);
      setLoading(false);
      return r;
    } catch (e) {
      setLoading(false);
      if (e.message.includes('Session expired')) { logout(); }
      throw e;
    }
  }, [token, logout]);
  return { loading, run, token };
}

// ── Recharts custom tooltip ───────────────────────────────────
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: '#0d1829', border: '1px solid rgba(99,179,237,0.18)', borderRadius: 8, padding: '10px 14px', fontSize: 13 }}>
      <div style={{ color: 'var(--text-2)', marginBottom: 4 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color, fontWeight: 600 }}>{p.name}: {(p.value || 0).toLocaleString()}</div>
      ))}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// PAGE: Smart Analytics
// ══════════════════════════════════════════════════════════════
function PageAnalytics() {
  const [data, setData] = useState(null);
  const { loading, run, token } = useApi();
  const chartReady = useChartReady();

  const load = useCallback(async () => {
    try {
      const r = await run((tok) => apiFetch(`${API}/analytics`, {}, tok));
      setData(r.data);
    } catch (e) { pushToast('error', 'Analytics failed', e.message); }
  }, [run]);

  useEffect(() => { load(); }, [load]);

  const COLORS = ['#10d9a0', '#38bdf8', '#f59e0b', '#f87171', '#a78bfa'];

  if (loading && !data) return <div className="spinner spinner-lg" />;

  if (!data) return (
    <div className="flex-center" style={{ minHeight: 300, color: 'var(--text-2)' }}>No data yet.</div>
  );

  const chartData = data.table_data.slice(0, 8).map(r => ({
    name: r.FarmerID,
    yield: r.Yield,
    crop: r.Crop,
  }));

  // Pie – crop distribution of table data
  const cropCount = {};
  data.table_data.forEach(r => { cropCount[r.Crop] = (cropCount[r.Crop] || 0) + 1; });
  const pieData = Object.entries(cropCount).map(([name, value]) => ({ name, value }));

  return (
    <div>
      {/* Section header */}
      <div className="flex-between" style={{ marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: '1.375rem', fontWeight: 700, letterSpacing: '-0.02em' }}>Smart Analytics</h2>
          <p className="text-muted" style={{ fontSize: '0.8125rem', marginTop: 4 }}>Real-time agri intelligence powered by NumPy &amp; Pandas</p>
        </div>
        <button className="btn btn-ghost" onClick={load} disabled={loading} style={{ gap: 6 }}>
          <RefreshCw size={14} className={loading ? 'spin-once' : ''} /> Refresh
        </button>
      </div>

      {/* KPI row */}
      <div className="stat-grid">
        <div className="card stat-card">
          <div className="stat-icon" style={{ background: 'rgba(16,217,160,0.15)' }}>
            <Users size={18} color="var(--emerald)" />
          </div>
          <div>
            <div className="stat-val">{data.total_farmers}</div>
            <div className="stat-lbl">Total Farmers</div>
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-icon" style={{ background: 'rgba(56,189,248,0.12)' }}>
            <Activity size={18} color="var(--sky)" />
          </div>
          <div>
            <div className="stat-val">{data.average_yield.toLocaleString()}</div>
            <div className="stat-lbl">Avg Yield (kg)</div>
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-icon" style={{ background: 'rgba(245,158,11,0.15)' }}>
            <Leaf size={18} color="var(--amber)" />
          </div>
          <div>
            <div className="stat-val">{data.high_yield_crops}</div>
            <div className="stat-lbl">High-Yield Crops</div>
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-icon" style={{ background: 'rgba(248,113,113,0.15)' }}>
            <ShieldAlert size={18} color="var(--red)" />
          </div>
          <div>
            <div className="stat-val text-emerald">{data.most_profitable_crop}</div>
            <div className="stat-lbl">Top Profitable Crop</div>
          </div>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card" style={{ padding: '20px 20px 10px' }}>
          <div style={{ fontWeight: 600, marginBottom: 16, fontSize: '0.875rem' }}>Yield by Farmer (kg)</div>
          <div className="chart-container">
            {chartReady && <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barCategoryGap="35%">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-2)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-2)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `${(v/1000).toFixed(1)}k`} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="yield" name="Yield" radius={[4, 4, 0, 0]}>
                  {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>}
          </div>
        </div>

        <div className="card" style={{ padding: '20px 20px 10px' }}>
          <div style={{ fontWeight: 600, marginBottom: 16, fontSize: '0.875rem' }}>Crop Distribution</div>
          <div className="chart-container">
            {chartReady && <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={3}>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: 'var(--text-2)' }} />
              </PieChart>
            </ResponsiveContainer>}
          </div>
        </div>
      </div>

      {/* Full yield table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', fontWeight: 600, fontSize: '0.875rem' }}>Sample Yield Records</div>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Farmer ID</th><th>Crop</th><th>Yield (kg)</th><th>Price (Rs/kg)</th><th>Profit Grade</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.table_data.map((r, i) => (
                <tr key={i}>
                  <td><span style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--sky)' }}>{r.FarmerID}</span></td>
                  <td>{r.Crop}</td>
                  <td style={{ fontWeight: 600 }}>{r.Yield.toLocaleString()}</td>
                  <td>₹{r.Price}</td>
                  <td>
                    <span className={`badge ${r.Profit === 'High' ? 'badge-emerald' : r.Profit === 'Medium' ? 'badge-sky' : 'badge-red'}`}>
                      {r.Profit}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${r.Status === 'Smart Farmer' ? 'badge-emerald' : r.Status === 'Profitable Crop' ? 'badge-amber' : 'badge-red'}`}>
                      {r.Status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE: Farmer Registration
// ══════════════════════════════════════════════════════════════
function PageAddFarmer() {
  const { loading, run, token } = useApi();
  const [lastFarmer, setLastFarmer] = useState(null);
  const formRef = useRef();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      farmer_id: fd.get('farmer_id').trim().toUpperCase(),
      name: fd.get('name').trim(),
      region: fd.get('region').trim(),
      land_size: parseFloat(fd.get('land_size')),
    };
    try {
      await run((tok) => apiFetch(`${API}/farmer`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }, tok));
      setLastFarmer(payload);
      pushToast('success', 'Farmer registered!', `${payload.name} (${payload.farmer_id}) added.`);
      formRef.current?.reset();
    } catch (e) {
      pushToast('error', 'Registration failed', e.message);
    }
  };

  const regions = ['Guntur', 'Rayalaseema', 'Kurnool', 'Godavari', 'Krishna'];

  return (
    <div className="form-page">
      <div className="form-section-title">Register New Farmer</div>
      <div className="form-section-sub">Add a farmer profile to the AgriPulse database. The Farmer ID will be used across all modules.</div>

      <div className="card">
        <form onSubmit={handleSubmit} ref={formRef} className="form-grid-2">
          <div className="field span-2">
            <label>Farmer ID</label>
            <input name="farmer_id" required placeholder="e.g. F101" />
          </div>
          <div className="field">
            <label>Full Name</label>
            <input name="name" required placeholder="e.g. Ramesh Kumar" />
          </div>
          <div className="field">
            <label>Region</label>
            <select name="region" required>
              <option value="">— Select Region —</option>
              {regions.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="field span-2">
            <label>Land Size (acres)</label>
            <input type="number" step="0.01" min="0.1" name="land_size" required placeholder="e.g. 3.5" />
          </div>
          <div className="span-2 mt-16">
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%' }}>
              {loading ? <><div className="spinner" />Registering…</> : <><Users size={16} />Register Farmer</>}
            </button>
          </div>
        </form>
      </div>

      {lastFarmer && (
        <div className="result-panel success mt-24">
          <h4>✓ Registered Successfully</h4>
          <div className="result-row"><span className="rk">Farmer ID</span><span className="rv" style={{ color: 'var(--sky)' }}>{lastFarmer.farmer_id}</span></div>
          <div className="result-row"><span className="rk">Name</span><span className="rv">{lastFarmer.name}</span></div>
          <div className="result-row"><span className="rk">Region</span><span className="rv">{lastFarmer.region}</span></div>
          <div className="result-row"><span className="rk">Land Size</span><span className="rv">{lastFarmer.land_size} acres</span></div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE: Crop Selection
// ══════════════════════════════════════════════════════════════
const CROPS_META = [
  { name: 'Rice',      soil: 'Alluvial', season: 'Kharif' },
  { name: 'Cotton',    soil: 'Black',    season: 'Kharif' },
  { name: 'Groundnut', soil: 'Red',      season: 'Kharif' },
  { name: 'Maize',     soil: 'Red',      season: 'Rabi'   },
  { name: 'Wheat',     soil: 'Alluvial', season: 'Rabi'   },
];

function PageCropSelection() {
  const { loading, run, token } = useApi();
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setResult(null);
    const fd = new FormData(e.target);
    const payload = {
      farmer_id: fd.get('farmer_id').trim().toUpperCase(),
      crop_name: fd.get('crop_name'),
      soil_type: fd.get('soil_type'),
      season: fd.get('season'),
    };
    try {
      const r = await run((tok) => apiFetch(`${API}/crop_selection`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }, tok));
      setResult({ ...r, ...payload });
      pushToast('success', 'Crop recorded', `${payload.crop_name} → ${r.suitability}`);
    } catch (e) {
      pushToast('error', 'Crop selection failed', e.message);
    }
  };

  return (
    <div className="form-page">
      <div className="form-section-title">Crop Suitability Checker</div>
      <div className="form-section-sub">Select a crop for a farmer and instantly assess soil & seasonal suitability.</div>

      {/* Crop quick-reference cards */}
      <div className="crop-grid" style={{ marginBottom: 24 }}>
        {CROPS_META.map(c => (
          <div key={c.name} className="card card-sm" style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: 700, color: 'white', marginBottom: 4 }}>{c.name}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-2)' }}>{c.soil} soil</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--emerald)', marginTop: 2 }}>{c.season}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <form onSubmit={handleSubmit} className="form-grid-2">
          <div className="field span-2">
            <label>Farmer ID</label>
            <input name="farmer_id" required placeholder="e.g. F601" />
          </div>
          <div className="field">
            <label>Crop</label>
            <select name="crop_name" required>
              <option value="">— Select Crop —</option>
              {CROPS_META.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Soil Type</label>
            <select name="soil_type" required>
              <option value="">— Select Soil —</option>
              {['Alluvial', 'Black', 'Red', 'Sandy'].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="field span-2">
            <label>Season</label>
            <select name="season" required>
              <option value="">— Select Season —</option>
              <option value="Kharif">Kharif (Jun–Nov)</option>
              <option value="Rabi">Rabi (Nov–Apr)</option>
            </select>
          </div>
          <div className="span-2 mt-16">
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%' }}>
              {loading ? <><div className="spinner" />Checking…</> : <><Leaf size={16} />Check Suitability</>}
            </button>
          </div>
        </form>
      </div>

      {result && (
        <div className={`result-panel ${result.suitability === 'Suitable' ? 'success' : 'warning'} mt-24`}>
          <h4>{result.suitability === 'Suitable' ? '✓ Suitable Combination' : '⚠ Suboptimal Combination'}</h4>
          <div className="result-row"><span className="rk">Farmer</span><span className="rv">{result.farmer_id}</span></div>
          <div className="result-row"><span className="rk">Crop</span><span className="rv">{result.crop_name}</span></div>
          <div className="result-row"><span className="rk">Soil</span><span className="rv">{result.soil_type}</span></div>
          <div className="result-row"><span className="rk">Season</span><span className="rv">{result.season}</span></div>
          <div className="result-row">
            <span className="rk">Suitability</span>
            <span className={`badge ${result.suitability === 'Suitable' ? 'badge-emerald' : 'badge-amber'}`}>{result.suitability}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE: Yield Prediction
// ══════════════════════════════════════════════════════════════
function PageYieldPrediction() {
  const { loading, run, token } = useApi();
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setResult(null);
    const fd = new FormData(e.target);
    const payload = {
      farmer_id: fd.get('farmer_id').trim().toUpperCase(),
      crop_name: fd.get('crop_name'),
      rainfall: parseFloat(fd.get('rainfall')),
      temperature: parseFloat(fd.get('temperature')),
    };
    try {
      const r = await run((tok) => apiFetch(`${API}/predict_yield`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }, tok));
      setResult({ ...r.data, crop_name: payload.crop_name });
      pushToast('success', 'Prediction complete', `Estimated yield: ${Math.round(r.data.estimated_yield).toLocaleString()} kg`);
    } catch (e) {
      pushToast('error', 'Prediction failed', e.message);
    }
  };

  const profColor = (p) => p === 'High' ? 'var(--emerald)' : p === 'Medium' ? 'var(--amber)' : 'var(--red)';

  return (
    <div className="form-page">
      <div className="form-section-title">Yield Prediction Engine</div>
      <div className="form-section-sub">Enter environmental parameters to get an AI-assisted yield forecast using mathematical modelling.</div>

      <div className="card">
        <form onSubmit={handleSubmit} className="form-grid-2">
          <div className="field">
            <label>Farmer ID</label>
            <input name="farmer_id" required placeholder="e.g. F601" />
          </div>
          <div className="field">
            <label>Crop</label>
            <select name="crop_name" required>
              <option value="">— Select Crop —</option>
              {CROPS_META.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Rainfall (mm)</label>
            <input type="number" step="0.1" min="0" name="rainfall" required placeholder="e.g. 850" />
          </div>
          <div className="field">
            <label>Temperature (°C)</label>
            <input type="number" step="0.1" name="temperature" required placeholder="e.g. 28" />
          </div>
          <div className="span-2 mt-16">
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%' }}>
              {loading ? <><div className="spinner" />Computing…</> : <><CloudRain size={16} />Run Prediction</>}
            </button>
          </div>
        </form>
      </div>

      {result && (
        <div className="result-panel success mt-24">
          <h4>Prediction Summary — {result.crop_name}</h4>
          <div className="result-row">
            <span className="rk">Estimated Yield</span>
            <span className="rv" style={{ fontSize: '1.25rem', color: 'var(--emerald)' }}>
              {Math.round(result.estimated_yield).toLocaleString()} <span style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>kg</span>
            </span>
          </div>
          <div className="result-row">
            <span className="rk">Market Price</span>
            <span className="rv">₹{result.market_price} / kg</span>
          </div>
          <div className="result-row">
            <span className="rk">Est. Revenue</span>
            <span className="rv text-emerald">₹{(Math.round(result.estimated_yield) * result.market_price).toLocaleString()}</span>
          </div>
          <div className="result-row">
            <span className="rk">Profitability</span>
            <span className="rv" style={{ color: profColor(result.profitability) }}>{result.profitability}</span>
          </div>
          <div className="result-row">
            <span className="rk">Farmer Status</span>
            <span className={`badge ${result.status === 'Smart Farmer' ? 'badge-emerald' : 'badge-sky'}`}>{result.status}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE: Risk Analysis
// ══════════════════════════════════════════════════════════════
function PageRiskAnalysis() {
  const { loading, run, token } = useApi();
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setResult(null);
    const fd = new FormData(e.target);
    const farmer_id = fd.get('farmer_id').trim().toUpperCase();
    const crop_name = fd.get('crop_name');
    const rainfall_level = fd.get('rainfall_level');
    try {
      const r = await run((tok) => apiFetch(`${API}/risk_analysis?farmer_id=${farmer_id}&crop_name=${crop_name}&rainfall_level=${rainfall_level}`, {}, tok));
      setResult(r.data);
      const level = r.data.overall_risk;
      pushToast(level === 'High' ? 'error' : 'success', `Risk Level: ${level}`, r.data.status_flags.join(', '));
    } catch (e) {
      pushToast('error', 'Risk analysis failed', e.message);
    }
  };

  const riskColor = r => r === 'High' ? 'var(--red)' : r === 'Medium' ? 'var(--amber)' : 'var(--emerald)';
  const riskBadge = r => r === 'High' ? 'badge-red' : r === 'Medium' ? 'badge-amber' : 'badge-emerald';

  return (
    <div className="form-page">
      <div className="form-section-title">Risk Analysis Report</div>
      <div className="form-section-sub">Assess drought, flood and soil-mismatch risks for any farmer-crop combination.</div>

      <div className="card">
        <form onSubmit={handleSubmit} className="form-grid-2">
          <div className="field">
            <label>Farmer ID</label>
            <input name="farmer_id" required placeholder="e.g. F601" />
          </div>
          <div className="field">
            <label>Crop</label>
            <select name="crop_name" required>
              <option value="">— Select Crop —</option>
              {CROPS_META.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div className="field span-2">
            <label>Predicted Rainfall Level</label>
            <select name="rainfall_level" required>
              <option value="">— Select Level —</option>
              <option value="Low">Low — Drought risk</option>
              <option value="Normal">Normal — Optimal conditions</option>
              <option value="High">High — Flood risk</option>
            </select>
          </div>
          <div className="span-2 mt-16">
            <button type="submit" className="btn btn-danger" disabled={loading} style={{ width: '100%' }}>
              {loading ? <><div className="spinner" />Analysing…</> : <><ShieldAlert size={16} />Analyse Risk</>}
            </button>
          </div>
        </form>
      </div>

      {result && (
        <div className={`result-panel ${result.overall_risk === 'High' ? 'error' : 'success'} mt-24`}>
          <h4>Risk Assessment Result</h4>
          <div className="result-row">
            <span className="rk">Overall Risk</span>
            <span className={`badge ${riskBadge(result.overall_risk)}`} style={{ fontSize: '0.875rem', padding: '5px 14px' }}>
              {result.overall_risk}
            </span>
          </div>
          <div className="result-row">
            <span className="rk">Risk Flags</span>
            <span className="rv" style={{ color: riskColor(result.overall_risk), textAlign: 'right', maxWidth: '60%' }}>
              {result.status_flags.join(' · ')}
            </span>
          </div>
          <div style={{ marginTop: 12, padding: '10px 14px', background: 'rgba(0,0,0,0.2)', borderRadius: 8, fontSize: '0.8125rem', color: 'var(--text-2)' }}>
            {result.overall_risk === 'High'
              ? '⚠ High risk detected. Consider insurance, alternative crops, or irrigation infrastructure.'
              : '✓ Conditions look favourable. Proceed with standard farming practices.'}
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE: Market Demand
// ══════════════════════════════════════════════════════════════
function PageMarketDemand() {
  const { loading, run, token } = useApi();
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const chartReady = useChartReady();

  const allCrops = CROPS_META.map(c => c.name);

  const check = async (crop) => {
    setSelected(crop);
    setResult(null);
    try {
      const r = await run((tok) => apiFetch(`${API}/market_demand?crop_name=${crop}`, {}, tok));
      setResult({ ...r, crop });
      pushToast('success', 'Market data loaded', `${crop}: ${r.status}`);
    } catch (e) {
      pushToast('error', 'Market check failed', e.message);
    }
  };

  const MARKET_PRICES = { Rice: 22, Cotton: 50, Groundnut: 65, Maize: 18, Wheat: 25 };
  const chartData = allCrops.map(c => ({ name: c, price: MARKET_PRICES[c] }));

  const profitColor = s => s === 'Highly Profitable Crop' ? 'var(--emerald)' : s === 'Profitable Crop' ? 'var(--sky)' : 'var(--red)';

  return (
    <div>
      <div className="form-section-title">Market Demand Analysis</div>
      <div className="form-section-sub" style={{ marginBottom: 24 }}>Live market intelligence — prices, demand levels, and profitability signals.</div>

      {/* Price chart */}
      <div className="card" style={{ padding: '20px 20px 12px', marginBottom: 20 }}>
        <div style={{ fontWeight: 600, marginBottom: 14, fontSize: '0.875rem' }}>Market Price Overview (₹/kg)</div>
        <div className="chart-container" style={{ height: 200 }}>
          {chartReady && <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} barCategoryGap="40%">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: 'var(--text-2)', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-2)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${v}`} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="price" name="Price (₹/kg)" radius={[4, 4, 0, 0]}>
                {chartData.map((_, i) => <Cell key={i} fill={['#10d9a0', '#38bdf8', '#f59e0b', '#f87171', '#a78bfa'][i]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>}
        </div>
      </div>

      {/* Crop selector buttons */}
      <div className="crop-grid" style={{ marginBottom: 24 }}>
        {allCrops.map(c => (
          <button key={c} className={`crop-btn ${selected === c ? 'selected' : ''}`} onClick={() => check(c)} disabled={loading}>
            <Sprout size={20} />
            {c}
          </button>
        ))}
      </div>

      {loading && <div className="spinner" style={{ margin: '20px auto' }} />}

      {result && (
        <div className="result-panel success">
          <h4>Market Intelligence — {result.crop}</h4>
          <div className="result-row">
            <span className="rk">Market Price</span>
            <span className="rv" style={{ fontSize: '1.25rem', color: 'var(--emerald)' }}>₹{result.price}<span style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>/kg</span></span>
          </div>
          <div className="result-row">
            <span className="rk">Demand Status</span>
            <span className="rv" style={{ color: profitColor(result.status) }}>{result.status}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE: Reward Engine
// ══════════════════════════════════════════════════════════════
function PageRewardEngine() {
  const { loading, run, token } = useApi();
  const [winner, setWinner] = useState(null);

  const runEngine = async () => {
    setWinner(null);
    try {
      const r = await run((tok) => apiFetch(`${API}/reward_engine`, {}, tok));
      setWinner(r.data);
      pushToast('success', '🎉 Winner selected!', `${r.data.winner.name} has been awarded.`);
    } catch (e) {
      pushToast('error', 'Engine error', e.message);
    }
  };

  return (
    <div className="form-page">
      <div className="form-section-title">Smart Farmer Incentive Program</div>
      <div className="form-section-sub">Run the reward engine to randomly select a Smart Farmer and generate a unique incentive code.</div>
      <div className="card">
        <div className="action-hero">
          <div className="action-hero-icon" style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.25)' }}>
            <Gift size={34} color="var(--amber)" />
          </div>
          <h2>Farming Excellence Reward</h2>
          <p>Each run of the engine selects a registered farmer at random and generates a unique 8-character incentive code that can be redeemed for government subsidies and rewards.</p>
          <button className="btn btn-primary btn-xl mt-24" onClick={runEngine} disabled={loading}>
            {loading ? <><div className="spinner" />Selecting Winner…</> : <><Gift size={18} />Run Lottery System</>}
          </button>
        </div>

        {winner && (
          <div className="big-result" style={{ margin: '0 auto 32px' }}>
            <div style={{ fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--amber)', marginBottom: 12 }}>🏆 Winner Announced</div>
            <div style={{ fontSize: '1.375rem', fontWeight: 700, color: 'white', marginBottom: 4 }}>{winner.winner.name}</div>
            <div style={{ fontSize: '0.875rem', color: 'var(--text-2)', marginBottom: 16 }}>{winner.winner.farmer_id} · {winner.winner.region} · {winner.winner.land_size} acres</div>
            <hr className="divider" />
            <div style={{ fontSize: '0.75rem', color: 'var(--text-2)', marginBottom: 8 }}>Incentive Code</div>
            <div className="incentive-code">{winner.code}</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE: Global Yield
// ══════════════════════════════════════════════════════════════
function PageGlobalYield() {
  const { loading, run, token } = useApi();
  const [result, setResult] = useState(null);

  const compute = async () => {
    setResult(null);
    try {
      const r = await run((tok) => apiFetch(`${API}/recursive_yield`, {}, tok));
      setResult(r.total_yield);
      pushToast('success', 'Computation done', `${r.total_yield.toLocaleString()} kg total across all farmers.`);
    } catch (e) {
      pushToast('error', 'Computation failed', e.message);
    }
  };

  return (
    <div className="form-page">
      <div className="form-section-title">Recursive Global Yield Calculator</div>
      <div className="form-section-sub">Computes the total crop yield across all registered farmers using a recursive algorithm on the in-memory yield dataset.</div>

      <div className="card">
        <div className="action-hero">
          <div className="action-hero-icon" style={{ background: 'rgba(56,189,248,0.12)', border: '1px solid rgba(56,189,248,0.2)' }}>
            <Globe size={34} color="var(--sky)" />
          </div>
          <h2>Global Yield Summation</h2>
          <p>The recursive algorithm traverses every yield record in memory — adding each entry layer-by-layer — and returns the precise total production across all AgriPulse regions.</p>
          <button className="btn btn-primary btn-xl mt-24" onClick={compute} disabled={loading}>
            {loading ? <><div className="spinner" />Computing Recursively…</> : <><Globe size={18} />Compute Global Total</>}
          </button>
        </div>

        {result !== null && (
          <div className="big-result" style={{ margin: '0 auto 32px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--sky)', marginBottom: 16 }}>Total Global Production</div>
            <div className="big-num">{result.toLocaleString()}<span className="big-num-unit">kg</span></div>
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-2)', marginTop: 12 }}>
              = <strong style={{ color: 'white' }}>{(result / 1000).toFixed(2)}</strong> tonnes across all recorded fields
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// NAV CONFIG
// ══════════════════════════════════════════════════════════════
const PAGES = [
  { id: 'analytics',      label: 'Smart Analytics',      icon: BarChart2,   page: PageAnalytics,      section: 'Dashboard' },
  { id: 'add-farmer',     label: 'Farmer Registration',  icon: Users,       page: PageAddFarmer,      section: 'Operations' },
  { id: 'crop-selection', label: 'Crop Selection',       icon: Leaf,        page: PageCropSelection,  section: 'Operations' },
  { id: 'predict-yield',  label: 'Yield Prediction',     icon: CloudRain,   page: PageYieldPrediction,section: 'Operations' },
  { id: 'risk-analysis',  label: 'Risk Analysis',        icon: ShieldAlert, page: PageRiskAnalysis,   section: 'Intelligence' },
  { id: 'market-demand',  label: 'Market Demand',        icon: TrendingUp,  page: PageMarketDemand,   section: 'Intelligence' },
  { id: 'reward-engine',  label: 'Reward Engine',        icon: Gift,        page: PageRewardEngine,   section: 'Programmes' },
  { id: 'global-yield',   label: 'Global Yield Calc',    icon: Globe,       page: PageGlobalYield,    section: 'Programmes' },
];

// Lazy-load AuthPage at module level
const AuthPage = React.lazy(() => import('./AuthPage'));

// ══════════════════════════════════════════════════════════════
// APP ROOT
// ══════════════════════════════════════════════════════════════
export default function App() {
  const [activeId, setActiveId] = useState('analytics');
  const { isAuth, user, logout } = useAuth();

  const active = PAGES.find(p => p.id === activeId);
  const PageComponent = active.page;
  const sections = [...new Set(PAGES.map(p => p.section))];

  // Show auth screen when not logged in
  if (!isAuth) {
    return (
      <React.Suspense fallback={<div className="flex-center" style={{height:'100%'}}><div className="spinner spinner-lg"/></div>}>
        <AuthPage />
      </React.Suspense>
    );
  }

  return (
    <>
      <div className="app-shell">
        {/* ── Sidebar ── */}
        <nav className="sidebar">
          <div className="sidebar-brand">
            <div className="logo-icon">
              <Sprout size={20} color="white" />
            </div>
            <span className="brand-name">AgriPulse</span>
            <span className="brand-badge">Pro</span>
          </div>

          <div className="sidebar-nav">
            {sections.map(sec => {
              const items = PAGES.filter(p => p.section === sec);
              return (
                <React.Fragment key={sec}>
                  <div className="sidebar-section-label">{sec}</div>
                  {items.map(item => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        className={`nav-btn ${activeId === item.id ? 'active' : ''}`}
                        onClick={() => setActiveId(item.id)}
                      >
                        <Icon size={16} className="nav-icon" />
                        {item.label}
                      </button>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </div>

          <div className="sidebar-footer">
            <div className="system-status">
              <div className="status-dot" />
              API live · localhost:8000
            </div>
          </div>
        </nav>

        {/* ── Main ── */}
        <div className="main">
          <header className="topbar">
            <div>
              <div className="topbar-title">{active.label}</div>
              <div className="topbar-sub">AgriPulse Smart Farming Support System</div>
            </div>
            <div className="topbar-right">
              <span className="badge badge-emerald">
                <span className="status-dot" style={{ width: 5, height: 5 }} />
                System Online
              </span>
              {/* User pill */}
              <div className="user-pill">
                <div className="user-avatar">
                  {user?.full_name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <div>
                  <div className="user-name">{user?.full_name || user?.username}</div>
                  <div className="user-role">{user?.role}</div>
                </div>
              </div>
              {/* Logout */}
              <button className="logout-btn" onClick={logout}>
                <LogOut size={14} /> Sign Out
              </button>
            </div>
          </header>

          <div className="page">
            <PageComponent key={activeId} />
          </div>
        </div>
      </div>

      {/* Toast portal */}
      <ToastStack />
    </>
  );
}
