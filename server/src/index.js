import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from './db.js';
import { auth, jwtSecret } from './auth.js';
import { resources, validateActivityPayload, validateResourcePayload } from './resources.js';

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

const safeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'LeadFlow API' });
});

app.post('/api/auth/register', (req, res, next) => {
  const { name, email, password } = req.body || {};
  const normalizedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedName || normalizedName.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
      typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ message: 'Enter a name, valid email and password of at least 8 characters' });
  }

  try {
    const result = db.prepare(
      'INSERT INTO users(name, email, password) VALUES(?, ?, ?)'
    ).run(normalizedName, normalizedEmail, bcrypt.hashSync(password, 10));
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json({
      token: jwt.sign({ id: user.id }, jwtSecret, { expiresIn: '7d' }),
      user: safeUser(user)
    });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ message: 'Email already registered' });
    }
    return next(error);
  }
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
  if (!user || typeof password !== 'string' || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  return res.json({
    token: jwt.sign({ id: user.id }, jwtSecret, { expiresIn: '7d' }),
    user: safeUser(user)
  });
});

app.use('/api', auth);

app.get('/api/auth/me', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ message: 'Account not found' });
  return res.json(safeUser(user));
});

for (const [route, config] of Object.entries(resources)) {
  app.get(`/api/${route}`, (req, res) => {
    const args = [req.user.id];
    let sql = `SELECT * FROM ${config.table} WHERE user_id = ?`;
    const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    const searchableFields = config.fields.filter((field) =>
      ['name', 'company', 'email', 'title', 'status', 'source', 'related_to'].includes(field)
    );

    if (query && searchableFields.length) {
      sql += ` AND (${searchableFields.map((field) => `${field} LIKE ?`).join(' OR ')})`;
      args.push(...searchableFields.map(() => `%${query}%`));
    }
    if (req.query.status && route === 'leads') {
      sql += ' AND status = ?';
      args.push(String(req.query.status));
    }
    sql += ' ORDER BY id DESC';
    return res.json(db.prepare(sql).all(...args));
  });

  app.post(`/api/${route}`, (req, res) => {
    const { values, error } = validateResourcePayload(route, req.body);
    if (error) return res.status(400).json({ message: error });

    const fields = Object.keys(values);
    const columns = ['user_id', ...fields];
    const placeholders = columns.map(() => '?').join(', ');
    const result = db.prepare(
      `INSERT INTO ${config.table} (${columns.join(', ')}) VALUES (${placeholders})`
    ).run(req.user.id, ...fields.map((field) => values[field]));
    const record = db.prepare(
      `SELECT * FROM ${config.table} WHERE id = ? AND user_id = ?`
    ).get(result.lastInsertRowid, req.user.id);
    return res.status(201).json(record);
  });

  app.put(`/api/${route}/:id`, (req, res) => {
    const { values, error } = validateResourcePayload(route, req.body, { partial: true });
    if (error) return res.status(400).json({ message: error });

    const fields = Object.keys(values);
    const result = db.prepare(
      `UPDATE ${config.table} SET ${fields.map((field) => `${field} = ?`).join(', ')} WHERE id = ? AND user_id = ?`
    ).run(...fields.map((field) => values[field]), req.params.id, req.user.id);
    if (!result.changes) return res.status(404).json({ message: 'Record not found' });

    const record = db.prepare(
      `SELECT * FROM ${config.table} WHERE id = ? AND user_id = ?`
    ).get(req.params.id, req.user.id);
    return res.json(record);
  });

  app.delete(`/api/${route}/:id`, (req, res) => {
    const result = db.prepare(
      `DELETE FROM ${config.table} WHERE id = ? AND user_id = ?`
    ).run(req.params.id, req.user.id);
    if (!result.changes) return res.status(404).json({ message: 'Record not found' });
    return res.json({ success: true });
  });
}

app.get('/api/activities', (req, res) => {
  const rows = db.prepare(
    'SELECT * FROM activities WHERE user_id = ? ORDER BY activity_date DESC, id DESC'
  ).all(req.user.id);
  return res.json(rows);
});

app.post('/api/activities', (req, res) => {
  const { values, error } = validateActivityPayload(req.body);
  if (error) return res.status(400).json({ message: error });

  const result = db.prepare(
    'INSERT INTO activities(user_id, type, subject, details, related_to) VALUES(?, ?, ?, ?, ?)'
  ).run(req.user.id, values.type, values.subject, values.details, values.related_to);
  const activity = db.prepare(
    'SELECT * FROM activities WHERE id = ? AND user_id = ?'
  ).get(result.lastInsertRowid, req.user.id);
  return res.status(201).json(activity);
});

app.get('/api/dashboard', (req, res) => {
  const userId = req.user.id;
  const count = (sql) => db.prepare(sql).get(userId).total;
  const leads = count('SELECT COUNT(*) AS total FROM leads WHERE user_id = ?');
  const won = count("SELECT COUNT(*) AS total FROM leads WHERE user_id = ? AND status = 'Won'");
  const pendingTasks = count("SELECT COUNT(*) AS total FROM tasks WHERE user_id = ? AND status != 'Completed'");
  const pipelineValue = db.prepare(
    "SELECT COALESCE(SUM(value), 0) AS total FROM leads WHERE user_id = ? AND status NOT IN ('Won', 'Lost')"
  ).get(userId).total;
  const overdueTasks = db.prepare(
    "SELECT COUNT(*) AS total FROM tasks WHERE user_id = ? AND status != 'Completed' AND due_date < date('now')"
  ).get(userId).total;
  const sources = db.prepare(
    'SELECT source, COUNT(*) AS count FROM leads WHERE user_id = ? GROUP BY source ORDER BY count DESC'
  ).all(userId);
  const stages = db.prepare(
    'SELECT status, COUNT(*) AS count, COALESCE(SUM(value), 0) AS value FROM leads WHERE user_id = ? GROUP BY status'
  ).all(userId);
  const recent = db.prepare(
    'SELECT * FROM leads WHERE user_id = ? ORDER BY id DESC LIMIT 6'
  ).all(userId);

  return res.json({
    leads,
    won,
    conversion: leads ? Math.round((won / leads) * 100) : 0,
    pipelineValue,
    pendingTasks,
    overdueTasks,
    sources,
    stages,
    recent
  });
});

app.get('/api/reports', (req, res) => {
  const userId = req.user.id;
  const stages = db.prepare(
    'SELECT status, COUNT(*) AS count, COALESCE(SUM(value), 0) AS value FROM leads WHERE user_id = ? GROUP BY status'
  ).all(userId);
  const sources = db.prepare(
    'SELECT source, COUNT(*) AS count FROM leads WHERE user_id = ? GROUP BY source ORDER BY count DESC'
  ).all(userId);
  return res.json({ stages, sources });
});

app.get('/api/team', (req, res) => {
  const account = db.prepare(
    'SELECT id, name, email, role, created_at FROM users WHERE id = ?'
  ).get(req.user.id);
  return res.json(account ? [account] : []);
});

app.put('/api/profile', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (!name || name.length > 100) {
    return res.status(400).json({ message: 'Name must be between 1 and 100 characters' });
  }
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  return res.json(safeUser(user));
});

app.use((error, _req, res, _next) => {
  console.error(error);
  return res.status(500).json({ message: 'Unexpected server error' });
});

const port = Number(process.env.PORT || 5000);
app.listen(port, () => {
  console.log(`LeadFlow API running on http://localhost:${port}`);
});
