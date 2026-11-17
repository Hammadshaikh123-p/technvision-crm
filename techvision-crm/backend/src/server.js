
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

import authRoutes from './routes/auth.js';
import clientRoutes from './routes/clients.js';
import leadRoutes from './routes/leads.js';
import projectRoutes from './routes/projects.js';
import taskRoutes from './routes/tasks.js';
import employeeRoutes from './routes/employees.js';
import invoiceRoutes from './routes/invoices.js';
import dashboardRoutes from './routes/dashboard.js';
import profileRoutes from './routes/profile.js';
import userRoutes from './routes/users.js';
import teamRoutes from './routes/teams.js';
import contactRoutes from './routes/contacts.js';

const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173'
}));

app.use(express.json());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/users', userRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/contacts', contactRoutes);

// Error handling
app.use((err, _req, res, _next) => {
  console.error(err);

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      message: err.message
    });
  }

  res.status(500).json({
    message: 'Server error'
  });
});

const port = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is required');
  process.exit(1);
}

mongoose.connect(
  process.env.MONGO_URI ||
  'mongodb://127.0.0.1:27017/crm_database'
)
.then(() => {
  app.listen(port, () => {
    console.log(`API running at http://localhost:${port}`);
  });
})
.catch(error => {
  console.error('MongoDB connection failed:', error.message);

for (const [server, details] of error.reason?.servers || []) {
  console.error('Server:', server);
  console.error('Cause:', details.error?.message || 'Unknown');
}
  process.exit(1);
});
