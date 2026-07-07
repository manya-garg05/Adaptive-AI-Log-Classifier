import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Activity, Upload, BarChart3, Radio, ShieldAlert, CheckCircle, Zap, Cpu } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const API_BASE = '/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('classify');
  
  // Classify State
  const [logInput, setLogInput] = useState('');
  const [sourceInput, setSourceInput] = useState('Linux');
  const [singleResult, setSingleResult] = useState(null);
  const [loading, setLoading] = useState(false);
  
  // Analytics State
  const [stats, setStats] = useState({ total_classified: 0, history: [], feedback_pool: 0 });
  
  // Live Demo State
  const [isLive, setIsLive] = useState(false);
  const [liveLogs, setLiveLogs] = useState([]);
  const liveIntervalRef = useRef(null);

  // Fetch Stats
  const fetchStats = async () => {
    try {
      const res = await axios.get(`${API_BASE}/stats`);
      setStats(res.data);
    } catch (e) { console.error("Error fetching stats:", e); }
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 5000);
    return () => clearInterval(interval);
  }, []);

  // --- HANDLERS ---
  const handleClassify = async () => {
    if (!logInput) return;
    setLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/classify`, { log_message: logInput, source: sourceInput });
      setSingleResult(res.data);
      fetchStats();
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const handleBatchUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    
    setLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/batch`, formData);
      
      // Auto-download the result CSV
      const csvContent = "data:text/csv;charset=utf-8," 
        + Object.keys(res.data[0]).join(",") + "\n" 
        + res.data.map(row => Object.values(row).map(v => `"${v}"`).join(",")).join("\n");
      
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", "classified_logs.csv");
      document.body.appendChild(link);
      link.click();
      
      alert("Batch classification complete! Downloading results...");
      fetchStats();
    } catch (err) { alert("Error processing batch"); }
    setLoading(false);
  };

  const toggleLiveDemo = () => {
    if (isLive) {
      clearInterval(liveIntervalRef.current);
      setIsLive(false);
    } else {
      setIsLive(true);
      const sampleLogs = [
        { src: "Linux", msg: "sshd[1234]: Failed password for root from 192.168.1.50" },
        { src: "OpenStack", msg: "nova.exception.NoValidHost: Not enough hosts available" },
        { src: "System", msg: "Backup completed successfully at 02:00 AM" },
        { src: "App", msg: "CRITICAL: GPU thermal throttle at 105C! Memory bank offline." },
        { src: "DB", msg: "slow query (15s): SELECT * FROM heavy_table" }
      ];
      
      liveIntervalRef.current = setInterval(async () => {
        const randomLog = sampleLogs[Math.floor(Math.random() * sampleLogs.length)];
        try {
          const res = await axios.post(`${API_BASE}/classify`, { log_message: randomLog.msg, source: randomLog.src });
          setLiveLogs(prev => [res.data, ...prev].slice(0, 15)); // Keep last 15
        } catch (e) {}
      }, 2200);
    }
  };

  // --- HELPERS ---
  const getBadgeClass = (label) => {
    if (!label) return "Default";
    if (label.includes("Security")) return "Security";
    if (label.includes("Workflow")) return "Workflow";
    if (label.includes("User")) return "User";
    if (label.includes("Notification")) return "Notification";
    if (label.includes("Performance")) return "Performance";
    return "Default";
  };

  // --- DATA PROCESSING FOR CHARTS ---
  const labelCounts = stats.history.reduce((acc, curr) => {
    acc[curr.label] = (acc[curr.label] || 0) + 1;
    return acc;
  }, {});
  const chartData = Object.keys(labelCounts).map(k => ({ name: k, count: labelCounts[k] }));

  const routeCounts = stats.history.reduce((acc, curr) => {
    acc[curr.routed_by] = (acc[curr.routed_by] || 0) + 1;
    return acc;
  }, {});
  const COLORS = ['#1D9E75', '#2A7B9B', '#EF9F27', '#E24B4A'];
  const pieData = Object.keys(routeCounts).map(k => ({ name: k, value: routeCounts[k] }));

  return (
    <div className="app-container">
      <div className="header">
        <h1>Adaptive MLOps Log Classifier</h1>
        <p>4-Tier Cascade Architecture (Regex → Fast ML → Zero-Shot → LLM)</p>
      </div>

      <div className="tabs">
        <button className={`tab-btn ${activeTab === 'classify' ? 'active' : ''}`} onClick={() => setActiveTab('classify')}><Activity size={18} style={{display:'inline', marginRight:'8px'}}/>Classify</button>
        <button className={`tab-btn ${activeTab === 'batch' ? 'active' : ''}`} onClick={() => setActiveTab('batch')}><Upload size={18} style={{display:'inline', marginRight:'8px'}}/>Batch CSV</button>
        <button className={`tab-btn ${activeTab === 'analytics' ? 'active' : ''}`} onClick={() => setActiveTab('analytics')}><BarChart3 size={18} style={{display:'inline', marginRight:'8px'}}/>Analytics</button>
        <button className={`tab-btn ${activeTab === 'live' ? 'active' : ''}`} onClick={() => setActiveTab('live')}><Radio size={18} style={{display:'inline', marginRight:'8px'}}/>Live Demo</button>
      </div>

      {/* TAB 1: CLASSIFY */}
      {activeTab === 'classify' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
          <div className="card">
            <h2 style={{marginTop:0}}>Inspect a Log</h2>
            <div className="input-group">
              <label>System Source</label>
              <select value={sourceInput} onChange={e => setSourceInput(e.target.value)}>
                <option>Linux</option><option>OpenStack</option><option>HDFS</option><option>App</option><option>Custom</option>
              </select>
            </div>
            <div className="input-group">
              <label>Raw Log Message</label>
              <textarea value={logInput} onChange={e => setLogInput(e.target.value)} placeholder="Paste a server log here..."></textarea>
            </div>
            <button className="btn-primary" onClick={handleClassify} disabled={loading}>
              {loading ? "Processing..." : "Run Classification"} <Zap size={18} />
            </button>

            {singleResult && (
              <div className="result-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <span className={`badge ${getBadgeClass(singleResult.label)}`}>{singleResult.label}</span>
                  <span className="route-badge">via {singleResult.routed_by}</span>
                </div>
                <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '0.2rem' }}>Drain3 Normalized Template:</p>
                <code style={{ background: '#1e293b', padding: '0.5rem', display: 'block', borderRadius: '4px', marginBottom: '1rem' }}>
                  {singleResult.template || "N/A"}
                </code>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <span style={{ fontSize: '0.9rem', color: '#cbd5e1' }}>Confidence:</span>
                  <div style={{ flex: 1, background: '#334155', height: '8px', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${singleResult.confidence * 100}%`, background: singleResult.confidence > 0.8 ? '#1D9E75' : singleResult.confidence > 0.4 ? '#EF9F27' : '#E24B4A', height: '100%' }}></div>
                  </div>
                  <span style={{ fontSize: '0.9rem', fontWeight: 'bold' }}>{(singleResult.confidence * 100).toFixed(1)}%</span>
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <h2 style={{marginTop:0}}>Recent Pipeline History</h2>
            <div style={{ overflowX: 'auto' }}>
              <table className="history-table">
                <thead><tr><th>Source</th><th>Label</th><th>Route</th></tr></thead>
                <tbody>
                  {stats.history.slice(-8).reverse().map((h, i) => (
                    <tr key={i}>
                      <td>{h.source}</td>
                      <td><span className={`badge ${getBadgeClass(h.label)}`} style={{fontSize:'0.75rem'}}>{h.label}</span></td>
                      <td style={{fontFamily:'monospace', fontSize:'0.8rem', color:'#94a3b8'}}>{h.routed_by}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BATCH CSV */}
      {activeTab === 'batch' && (
        <div className="card" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
          <Upload size={48} color="#38bdf8" style={{ marginBottom: '1rem' }} />
          <h2>Upload CSV for Batch Processing</h2>
          <p style={{ color: '#94a3b8', marginBottom: '2rem' }}>Must contain a <code>log_message</code> column. Auto-downloads labeled results.</p>
          <input type="file" accept=".csv" onChange={handleBatchUpload} style={{ display: 'block', margin: '0 auto', color: '#cbd5e1' }} />
          {loading && <p style={{ marginTop: '2rem', color: '#38bdf8', fontWeight: 'bold' }}>Processing... Please wait.</p>}
        </div>
      )}

      {/* TAB 3: ANALYTICS */}
      {activeTab === 'analytics' && (
        <div>
          <div className="stat-grid">
            <div className="stat-card"><h3>Total Classified</h3><p>{stats.total_classified}</p></div>
            <div className="stat-card"><h3>Active Learning Pool</h3><p>{stats.feedback_pool}</p></div>
            <div className="stat-card"><h3>API Cost Saved</h3><p style={{color:'#1D9E75'}}>~95%</p></div>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Label Distribution</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}><XAxis dataKey="name" stroke="#94a3b8"/><YAxis stroke="#94a3b8"/><Tooltip contentStyle={{backgroundColor:'#0f172a', border:'1px solid #334155'}}/><Bar dataKey="count" fill="#38bdf8" radius={[4,4,0,0]} /></BarChart>
              </ResponsiveContainer>
            </div>
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Routing Distribution</h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={pieData} innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">
                    {pieData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{backgroundColor:'#0f172a', border:'1px solid #334155'}}/>
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: LIVE DEMO */}
      {activeTab === 'live' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{marginTop:0}}>Live Server Stream</h2>
            <button onClick={toggleLiveDemo} style={{ background: isLive ? '#7f1d1d' : '#14532d', color: 'white', border: 'none', padding: '0.5rem 1rem', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
              {isLive ? 'Stop Stream' : 'Start Stream'}
            </button>
          </div>
          <p style={{ color: '#94a3b8' }}>Simulates incoming server traffic routed through the AI cascade.</p>
          
          <div style={{ background: '#0f172a', padding: '1rem', borderRadius: '8px', minHeight: '400px', border: '1px solid #334155' }}>
            {liveLogs.map((log, idx) => (
              <div key={idx} style={{ padding: '0.75rem', borderBottom: '1px solid #1e293b', display: 'flex', gap: '1rem', alignItems: 'center', animation: 'fadeIn 0.5s ease-in' }}>
                <span style={{ color: '#94a3b8', fontSize: '0.8rem', minWidth: '80px' }}>[{log.source}]</span>
                <span className={`badge ${getBadgeClass(log.label)}`} style={{ minWidth: '120px', textAlign: 'center' }}>{log.label}</span>
                <span style={{ color: '#f8fafc', flex: 1, fontFamily: 'monospace', fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{log.log_message}</span>
                <span className="route-badge">{log.routed_by}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}