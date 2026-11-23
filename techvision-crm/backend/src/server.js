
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

// Allowed frontend URLs
const allowedOrigins = [
  'http://localhost:5173',
  'https://technvision-crm.vercel.app',
  'https://technvision-crm-git-clerk-cf5873-hammadjameel121-7339s-projects.vercel.app',
  ...(process.env.CLIENT_URL || '')
    .split(',')
    .map(url => url.trim())
    .filter(Boolean)
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error('CORS origin not allowed'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// MongoDB connection
const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
let connectionPromise;

function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return Promise.resolve();
  }

  if (!mongoUri) {
    return Promise.reject(new Error('MONGODB_URI is missing'));
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(mongoUri)
      .catch(error => {
        connectionPromise = null;
        throw error;
      });
  }

  return connectionPromise;
}

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await connectDB();

    res.json({
      status: 'ok',
      database: 'connected'
    });
  } catch (error) {
    console.error('Database connection failed:', error.message);

    res.status(503).json({
      status: 'error',
      database: 'disconnected'
    });
  }
});

// Ensure database is connected
app.use('/api', async (_req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

// CRM routes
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

// Error handler
app.use((err, _req, res, _next) => {
  console.error(err);

  if (err.message === 'CORS origin not allowed') {
    return res.status(403).json({
      message: 'Origin not allowed'
    });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      message: err.message
    });
  }

  res.status(500).json({
    message: 'Server error'
  });
});

export default app;

// Local development server
if (!process.env.VERCEL) {
  const port = process.env.PORT || 5000;

  connectDB()
    .then(() => {
      app.listen(port, () => {
        console.log(`API running at http://localhost:${port}`);
      });
    })
    .catch(error => {
      console.error('MongoDB connection failed:', error.message);
      process.exitCode = 1;
    });
}
