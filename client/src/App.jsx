import { useEffect, useState, useCallback } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  Activity, Bell, CheckSquare, ChartNoAxesCombined, Contact, Download,
  IndianRupee, KanbanSquare, LayoutDashboard, LogOut, Menu, Package,
  Plus, Search, Settings, Target, Users
} from 'lucide-react';
import {
  Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import api from './api';

const links = [
  ['Overview', '/', LayoutDashboard],
  ['Leads', '/leads', Users],
  ['Pipeline', '/pipeline', KanbanSquare],
  ['Contacts', '/contacts', Contact],
  ['Tasks', '/tasks', CheckSquare],
  ['Activity', '/activity', Activity],
  ['Reports', '/reports', ChartNoAxesCombined],
  ['Products', '/products', Package],
  ['Team', '/team', Users],
  ['Settings', '/settings', Settings]
];

const leadStatuses = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];
const priorities = ['Low', 'Medium', 'High'];
const chartColors = ['#596bd8', '#20a383', '#f0a34d', '#9277d7', '#d46c89'];
const money = (amount) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0
}).format(Number(amount || 0));

function storedUser() {
  try {
    return JSON.parse(localStorage.getItem('lf_user') || 'null');
  } catch {
    localStorage.removeItem('lf_user');
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(storedUser);
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener('lf:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('lf:unauthorized', handleUnauthorized);
  }, []);

  function logout() {
    localStorage.removeItem('lf_token');
    localStorage.removeItem('lf_user');
    setUser(null);
  }

  if (!user) return <Auth onAuthenticated={setUser} />;

  const pageName = links.find(([, path]) => path === location.pathname)?.[0] || 'Overview';
  return (
    <div className="shell">
      <aside className={collapsed ? 'side collapsed' : 'side'}>
        <div className="brand">
          <b className="mark">L</b>
          {!collapsed && <strong>leadflow<span>.</span></strong>}
          <button aria-label="Toggle navigation" onClick={() => setCollapsed(!collapsed)}><Menu size={17} /></button>
        </div>
        <small className="side-label">WORKSPACE</small>
        <nav>
          {links.map(([name, path, Icon]) => (
            <Link key={path} className={location.pathname === path ? 'nav active' : 'nav'} to={path} title={collapsed ? name : undefined}>
              <Icon size={18} />{!collapsed && name}
            </Link>
          ))}
        </nav>
        <div className="side-user">
          <b className="avatar">{user.name?.[0]?.toUpperCase() || '?'}</b>
          {!collapsed && <span><b>{user.name}</b><small>{user.role}</small></span>}
          <button aria-label="Sign out" onClick={logout}><LogOut size={16} /></button>
        </div>
      </aside>
      <main>
        <header>
          <div>
            <small>LEADFLOW / {pageName.toUpperCase()}</small>
            <h1>{pageName}</h1>
          </div>
          <div className="header-right">
            <span title="Notifications are not enabled in this version"><Bell size={17} /></span>
            <b className="avatar">{user.name?.[0]?.toUpperCase() || '?'}</b>
          </div>
        </header>
        <div className="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/leads" element={<Leads />} />
            <Route path="/pipeline" element={<Pipeline />} />
            <Route path="/contacts" element={<Resource type="contacts" title="Contacts" />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/activity" element={<Activities />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/products" element={<Resource type="products" title="Products" />} />
            <Route path="/team" element={<Team user={user} />} />
            <Route path="/settings" element={<Profile user={user} onUpdated={setUser} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

function Auth({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const { data } = await api.post(`/auth/${mode}`, { name, email, password });
      localStorage.setItem('lf_token', data.token);
      localStorage.setItem('lf_user', JSON.stringify(data.user));
      onAuthenticated(data.user);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="auth">
      <form onSubmit={submit}>
        <div className="brand"><b className="mark">L</b><strong>leadflow<span>.</span></strong></div>
        <small className="eyebrow">SALES, IN FOCUS</small>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p>Keep customer context and next steps in one place.</p>
        {mode === 'register' && <label>Name<input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required maxLength={100} /></label>}
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label>
        <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={8} required /></label>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <button className="primary" disabled={saving}>{saving ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <p className="switch">
          {mode === 'login' ? 'Have the seeded demo account?' : 'Already registered?'}{' '}
          <button type="button" className="text-button" onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login'); }}>
            {mode === 'login' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
        <small className="hint">Demo sign-in: demo@leadflow.local / Leadflow@123</small>
      </form>
    </div>
  );
}

function useApiData(endpoint, { q = '', status = '' } = {}) {
  const [data, setData] = useState(() =>
    ['/leads', '/contacts', '/tasks', '/activities', '/products'].includes(endpoint) ? [] : null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get(endpoint, { params: { q, status } });
      setData(response.data);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [endpoint, q, status]);

  useEffect(() => { reload(); }, [reload]);
  return { data, loading, error, setError, reload };
}

function errorMessage(error) {
  return error.response?.data?.message || error.message || 'The request could not be completed.';
}

function ErrorMessage({ children }) {
  return <p className="error" role="alert">{children}</p>;
}

function Loading() {
  return <p className="loading" role="status">Loading workspace data…</p>;
}

function Intro({ text, action }) {
  return <div className="intro"><p>{text}</p>{action && <div>{action}</div>}</div>;
}

function Card({ label, value, Icon, sub }) {
  return (
    <div className="metric">
      <div><span>{label}</span><i><Icon size={18} /></i></div>
      <strong>{value}</strong>
      <small>{sub}</small>
    </div>
  );
}

function Dashboard() {
  const { data, loading, error } = useApiData('/dashboard');
  if (loading) return <Loading />;
  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  const dashboard = data || {};

  return (
    <>
      <Intro text="A focused view of active opportunities and follow-ups." action={<Link className="button secondary" to="/reports"><Download size={15} /> Reports</Link>} />
      <div className="metrics">
        <Card label="Total leads" value={dashboard.leads ?? 0} Icon={Users} sub="Across every stage" />
        <Card label="Deals won" value={dashboard.won ?? 0} Icon={Target} sub={`${dashboard.conversion ?? 0}% of all leads`} />
        <Card label="Open pipeline" value={money(dashboard.pipelineValue)} Icon={IndianRupee} sub="Excludes won and lost deals" />
        <Card label="Open tasks" value={dashboard.pendingTasks ?? 0} Icon={CheckSquare} sub={`${dashboard.overdueTasks ?? 0} overdue follow-ups`} />
      </div>
      <div className="charts">
        <section className="panel">
          <h3>Lead pipeline</h3><p>Opportunities by stage</p>
          <div className="chart"><ResponsiveContainer width="100%" height="100%">
            <BarChart data={dashboard.stages || []}><XAxis dataKey="status" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#596bd8" radius={[5, 5, 0, 0]} /></BarChart>
          </ResponsiveContainer></div>
        </section>
        <section className="panel">
          <h3>Lead sources</h3><p>Acquisition channel distribution</p>
          <div className="chart"><ResponsiveContainer width="100%" height="100%">
            <PieChart><Pie data={dashboard.sources || []} dataKey="count" nameKey="source" innerRadius={50} outerRadius={85} label>
              {(dashboard.sources || []).map((item, index) => <Cell key={item.source} fill={chartColors[index % chartColors.length]} />)}
            </Pie><Tooltip /></PieChart>
          </ResponsiveContainer></div>
        </section>
      </div>
      <section className="panel"><h3>Recently added leads</h3><LeadTable rows={dashboard.recent || []} /></section>
    </>
  );
}

function LeadTable({ rows, actions }) {
  return (
    <div className="scroll">
      <table><thead><tr><th>LEAD</th><th>COMPANY</th><th>STATUS</th><th>VALUE</th><th>OWNER</th>{actions && <th>ACTIONS</th>}</tr></thead>
        <tbody>{rows.map((row) => (
          <tr key={row.id}>
            <td><b>{row.name}</b><small>{row.email}</small></td>
            <td>{row.company || '—'}</td><td><span className="pill">{row.status}</span></td>
            <td>{money(row.value)}</td><td>{row.owner || '—'}</td>
            {actions && <td className="table-actions">{actions(row)}</td>}
          </tr>
        ))}</tbody>
      </table>
      {!rows.length && <p className="empty">No records match this view.</p>}
    </div>
  );
}

const leadFields = [
  { name: 'name', label: 'Full name', required: true },
  { name: 'company', label: 'Company' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'phone', label: 'Phone', type: 'tel' },
  { name: 'value', label: 'Deal value (INR)', type: 'number', min: 0 },
  { name: 'source', label: 'Source', options: ['Website', 'Referral', 'LinkedIn', 'Campaign', 'Event', 'Webinar', 'Other'] },
  { name: 'status', label: 'Status', options: leadStatuses },
  { name: 'priority', label: 'Priority', options: priorities },
  { name: 'owner', label: 'Owner' },
  { name: 'notes', label: 'Notes', multiline: true, full: true }
];

function Leads() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null);
  const { data: rows = [], loading, error, setError, reload } = useApiData('/leads', { q: query, status });

  async function save(values) {
    if (editing?.id) await api.put(`/leads/${editing.id}`, values);
    else await api.post('/leads', values);
    setEditing(null);
    await reload();
  }

  async function remove(id) {
    if (!window.confirm('Delete this lead? This cannot be undone.')) return;
    try {
      await api.delete(`/leads/${id}`);
      await reload();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  function exportCsv() {
    const columns = ['Name', 'Company', 'Email', 'Status', 'Value'];
    const lines = rows.map((row) => [row.name, row.company, row.email, row.status, row.value]);
    const csv = [columns, ...lines].map((line) => line.map((value) =>
      `"${String(value ?? '').replaceAll('"', '""')}"`
    ).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'leadflow-leads.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <Intro text="Track qualification, value and ownership from first contact to close." action={<>
        <button className="button secondary" onClick={exportCsv}><Download size={15} /> Export CSV</button>
        <button className="button primary" onClick={() => setEditing({ source: 'Website', status: 'New', priority: 'Medium', value: 0 })}><Plus size={15} /> Add lead</button>
      </>} />
      <div className="toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Search leads…" />
        <select aria-label="Filter leads by status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>{leadStatuses.map((item) => <option key={item}>{item}</option>)}
        </select>
        <small>{rows.length} records</small>
      </div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <section className="panel">
        {loading ? <Loading /> : <LeadTable rows={rows} actions={(row) => <>
          <button className="link-btn" onClick={() => setEditing(row)}>Edit</button>
          <button className="link-btn" onClick={() => remove(row.id)}>Delete</button>
        </>} />}
      </section>
      {editing && <RecordDialog key={editing.id || 'new-lead'} title={editing.id ? 'Edit lead' : 'Add lead'} fields={leadFields} initial={editing} onClose={() => setEditing(null)} onSave={save} />}
    </>
  );
}

function SearchBox({ value, onChange, placeholder }) {
  return <div className="search"><Search size={15} /><input placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} /></div>;
}

function Pipeline() {
  const { data: rows = [], loading, error, setError, reload } = useApiData('/leads');
  async function move(id, nextStatus) {
    setError('');
    try {
      await api.put(`/leads/${id}`, { status: nextStatus });
      await reload();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  return (
    <>
      <Intro text="Review each stage and move a deal when its qualification changes." />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {loading ? <Loading /> : <div className="pipeline">
        {leadStatuses.map((stage) => {
          const deals = rows.filter((row) => row.status === stage);
          return <div className="stage" key={stage}>
            <h4>{stage}<span>{deals.length}</span></h4>
            {deals.map((deal) => <article className="deal" key={deal.id}>
              <b>{deal.name}</b><small>{deal.company || 'No company'}</small><strong>{money(deal.value)}</strong>
              <label className="sr-only" htmlFor={`stage-${deal.id}`}>Move {deal.name} to stage</label>
              <select id={`stage-${deal.id}`} value={deal.status} onChange={(event) => move(deal.id, event.target.value)}>
                {leadStatuses.map((option) => <option key={option}>{option}</option>)}
              </select>
            </article>)}
          </div>;
        })}
      </div>}
    </>
  );
}

const resourceConfig = {
  contacts: {
    fields: [
      { name: 'name', label: 'Full name', required: true },
      { name: 'company', label: 'Company' },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'phone', label: 'Phone', type: 'tel' },
      { name: 'title', label: 'Job title' },
      { name: 'status', label: 'Status', options: ['Active', 'Inactive'] }
    ],
    columns: ['Name', 'Company', 'Email', 'Phone', 'Title']
  },
  products: {
    fields: [
      { name: 'name', label: 'Product name', required: true },
      { name: 'category', label: 'Category' },
      { name: 'price', label: 'Price (INR)', type: 'number', min: 0 },
      { name: 'description', label: 'Description', multiline: true, full: true }
    ],
    columns: ['Product', 'Category', 'Price', 'Description']
  }
};

function Resource({ type, title }) {
  const config = resourceConfig[type];
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const { data: rows = [], loading, error, setError, reload } = useApiData(`/${type}`, { q: query });

  async function save(values) {
    if (editing?.id) await api.put(`/${type}/${editing.id}`, values);
    else await api.post(`/${type}`, values);
    setEditing(null);
    await reload();
  }

  async function remove(id) {
    if (!window.confirm(`Delete this ${type === 'contacts' ? 'contact' : 'product'}? This cannot be undone.`)) return;
    try {
      await api.delete(`/${type}/${id}`);
      await reload();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  return (
    <>
      <Intro text={type === 'contacts' ? 'Keep customer details accurate and close to the work.' : 'Maintain the products and services used in sales conversations.'} action={<button className="button primary" onClick={() => setEditing({})}><Plus size={15} /> Add {type === 'contacts' ? 'contact' : 'product'}</button>} />
      <div className="toolbar"><SearchBox value={query} onChange={setQuery} placeholder={`Search ${title.toLowerCase()}…`} /><small>{rows.length} records</small></div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <section className="panel">
        {loading ? <Loading /> : <div className="scroll">
          <table><thead><tr>{config.columns.map((column) => <th key={column}>{column.toUpperCase()}</th>)}<th>ACTIONS</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id}>
              {type === 'contacts' ? <>
                <td><b>{row.name}</b></td><td>{row.company || '—'}</td><td>{row.email || '—'}</td><td>{row.phone || '—'}</td><td>{row.title || '—'}</td>
              </> : <>
                <td><b>{row.name}</b></td><td>{row.category || 'General'}</td><td>{money(row.price)}</td><td>{row.description || '—'}</td>
              </>}
              <td className="table-actions"><button className="link-btn" onClick={() => setEditing(row)}>Edit</button><button className="link-btn" onClick={() => remove(row.id)}>Delete</button></td>
            </tr>)}</tbody>
          </table>
          {!rows.length && <p className="empty">No records match this view.</p>}
        </div>}
      </section>
      {editing && <RecordDialog key={editing.id || `new-${type}`} title={`${editing.id ? 'Edit' : 'Add'} ${type === 'contacts' ? 'contact' : 'product'}`} fields={config.fields} initial={editing} onClose={() => setEditing(null)} onSave={save} />}
    </>
  );
}

const taskFields = [
  { name: 'title', label: 'Task title', required: true },
  { name: 'related_to', label: 'Related contact' },
  { name: 'due_date', label: 'Due date', type: 'date' },
  { name: 'priority', label: 'Priority', options: priorities },
  { name: 'description', label: 'Description', multiline: true, full: true }
];

function Tasks() {
  const [editing, setEditing] = useState(null);
  const { data: rows = [], loading, error, setError, reload } = useApiData('/tasks');

  async function save(values) {
    if (editing?.id) await api.put(`/tasks/${editing.id}`, values);
    else await api.post('/tasks', values);
    setEditing(null);
    await reload();
  }

  async function updateStatus(task) {
    try {
      await api.put(`/tasks/${task.id}`, { status: task.status === 'Completed' ? 'Pending' : 'Completed' });
      await reload();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this task? This cannot be undone.')) return;
    try {
      await api.delete(`/tasks/${id}`);
      await reload();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  return (
    <>
      <Intro text="Turn customer conversations into clear, time-bound next steps." action={<button className="button primary" onClick={() => setEditing({ due_date: new Date().toISOString().slice(0, 10), priority: 'Medium', status: 'Pending' })}><Plus size={15} /> New task</button>} />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <section className="panel">
        {loading ? <Loading /> : <div className="scroll">
          <table><thead><tr><th>TASK</th><th>RELATED TO</th><th>DUE DATE</th><th>PRIORITY</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
            <tbody>{rows.map((task) => <tr key={task.id}>
              <td><b>{task.title}</b><small>{task.description}</small></td><td>{task.related_to || '—'}</td><td>{task.due_date || '—'}</td>
              <td>{task.priority}</td><td><span className="pill">{task.status}</span></td>
              <td className="table-actions">
                <button className="link-btn" onClick={() => updateStatus(task)}>{task.status === 'Completed' ? 'Reopen' : 'Complete'}</button>
                <button className="link-btn" onClick={() => setEditing(task)}>Edit</button>
                <button className="link-btn" onClick={() => remove(task.id)}>Delete</button>
              </td>
            </tr>)}</tbody>
          </table>
          {!rows.length && <p className="empty">No tasks yet. Add the next customer follow-up.</p>}
        </div>}
      </section>
      {editing && <RecordDialog key={editing.id || 'new-task'} title={editing.id ? 'Edit task' : 'New follow-up task'} fields={taskFields} initial={editing} onClose={() => setEditing(null)} onSave={save} />}
    </>
  );
}

const activityFields = [
  { name: 'type', label: 'Activity type', options: ['Call', 'Email', 'Meeting', 'Note'] },
  { name: 'subject', label: 'Subject', required: true },
  { name: 'related_to', label: 'Related contact' },
  { name: 'details', label: 'Details', multiline: true, full: true }
];

function Activities() {
  const [showForm, setShowForm] = useState(false);
  const { data: rows = [], loading, error, reload } = useApiData('/activities');
  async function save(values) {
    await api.post('/activities', values);
    setShowForm(false);
    await reload();
  }

  return (
    <>
      <Intro text="A dated record of customer-facing work and useful context." action={<button className="button primary" onClick={() => setShowForm(true)}><Plus size={15} /> Log activity</button>} />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <section className="panel activity-list">
        {loading ? <Loading /> : rows.map((item) => <article key={item.id}>
          <b>{item.subject}</b><span className="pill">{item.type}</span>
          <p>{item.details || 'No additional notes.'}</p>
          <small>{item.related_to || 'No contact linked'} · {new Date(item.activity_date).toLocaleString()}</small>
        </article>)}
        {!loading && !rows.length && <p className="empty">No activities yet. Log the last customer interaction.</p>}
      </section>
      {showForm && <RecordDialog title="Log activity" fields={activityFields} initial={{ type: 'Call' }} onClose={() => setShowForm(false)} onSave={save} />}
    </>
  );
}

function Reports() {
  const { data, loading, error } = useApiData('/reports');
  if (loading) return <Loading />;
  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  const report = data || { stages: [], sources: [] };
  return (
    <>
      <Intro text="Compare lead volume and deal value by stage and acquisition source." />
      <div className="charts">
        <section className="panel"><h3>Leads by stage</h3><div className="chart"><ResponsiveContainer width="100%" height="100%">
          <BarChart data={report.stages}><XAxis dataKey="status" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#596bd8" /></BarChart>
        </ResponsiveContainer></div></section>
        <section className="panel"><h3>Lead source mix</h3><div className="chart"><ResponsiveContainer width="100%" height="100%">
          <PieChart><Pie data={report.sources} dataKey="count" nameKey="source" outerRadius={85} label>
            {report.sources.map((item, index) => <Cell key={item.source} fill={chartColors[index % chartColors.length]} />)}
          </Pie><Tooltip /></PieChart>
        </ResponsiveContainer></div></section>
      </div>
      <section className="panel"><div className="scroll">
        <table><thead><tr><th>STAGE</th><th>LEADS</th><th>DEAL VALUE</th></tr></thead>
          <tbody>{report.stages.map((item) => <tr key={item.status}><td>{item.status}</td><td>{item.count}</td><td>{money(item.value)}</td></tr>)}</tbody>
        </table>
        {!report.stages.length && <p className="empty">Reports will appear once leads have been added.</p>}
      </div></section>
    </>
  );
}

function Team({ user }) {
  return (
    <>
      <Intro text="Account details for the signed-in user." />
      <section className="panel">
        <div className="account-card">
          <b className="avatar">{user.name?.[0]?.toUpperCase() || '?'}</b>
          <div><h3>{user.name}</h3><p>{user.email}</p><span className="pill">{user.role}</span></div>
        </div>
        <p className="muted">Each account's data is isolated. Shared workspaces and team invitations are not included in this version.</p>
      </section>
    </>
  );
}

function Profile({ user, onUpdated }) {
  const [name, setName] = useState(user.name);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  async function save(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const { data } = await api.put('/profile', { name });
      localStorage.setItem('lf_user', JSON.stringify(data));
      onUpdated(data);
      setMessage('Profile updated.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Intro text="Update the account name shown in your workspace." />
      <section className="panel profile-form">
        <form onSubmit={save}>
          <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required /></label>
          <label>Email<input value={user.email} disabled /></label>
          <label>Role<input value={user.role} disabled /></label>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <button className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
          {message && <small className="success-message" role="status">{message}</small>}
        </form>
      </section>
    </>
  );
}

function RecordDialog({ title, fields, initial = {}, onSave, onClose }) {
  const [values, setValues] = useState(() => fields.reduce((current, field) => {
    if (current[field.name] === undefined && field.options) current[field.name] = field.options[0];
    return current;
  }, { ...initial }));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function setField(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
  }
  async function submit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(values);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <div className="modal-head"><h3 id="dialog-title">{title}</h3><button type="button" aria-label="Close dialog" onClick={onClose}>×</button></div>
        <form className="form" onSubmit={submit}>
          {fields.map((field) => <label key={field.name} className={field.full ? 'form-field full' : 'form-field'}>
            {field.label}
            {field.options ? <select value={values[field.name] ?? field.options[0]} onChange={(event) => setField(field.name, event.target.value)}>
              {field.options.map((option) => <option key={option}>{option}</option>)}
            </select> : field.multiline ? <textarea value={values[field.name] || ''} onChange={(event) => setField(field.name, event.target.value)} maxLength={2000} rows={3} /> : <input
              type={field.type || 'text'}
              min={field.min}
              required={field.required}
              maxLength={field.type === 'number' ? undefined : 2000}
              value={values[field.name] ?? ''}
              onChange={(event) => setField(field.name, event.target.value)}
            />}
          </label>)}
          {error && <div className="form-field full"><ErrorMessage>{error}</ErrorMessage></div>}
          <div className="form-actions">
            <button type="button" className="button secondary" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
