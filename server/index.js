import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server as SocketIo } from 'socket.io';
import cron from 'node-cron';
import dotenv from 'dotenv';
dotenv.config();

import authRoutes from './routes/auth.js';
import bloodBankRoutes from './routes/bloodBanks.js';
import donorRoutes from './routes/donors.js';
import alertRoutes from './routes/alerts.js';
import stockRoutes from './routes/stock.js';

import { initializeDatabase } from './database/init.js';
import { simulateStockUpdates } from './services/stockSimulation.js';
import { checkCriticalStock } from './services/alertService.js';

const app = express();
const server = http.createServer(app);
const io = new SocketIo(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());

// Make io available to routes
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/blood-banks', bloodBankRoutes);
app.use('/api/donors', donorRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/stock', stockRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  socket.on('join-blood-bank', (bloodBankId) => {
    socket.join(`blood-bank-${bloodBankId}`);
  });
  
  socket.on('join-donor', (donorId) => {
    socket.join(`donor-${donorId}`);
  });
  
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Initialize database and start server
const PORT = process.env.PORT || 3001;

initializeDatabase().then(() => {
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    
    // Start background services
    simulateStockUpdates(io);
    
    // Check for critical stock every 5 minutes
    cron.schedule('*/5 * * * *', () => {
      checkCriticalStock(io);
    });
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});

export { app, io };
