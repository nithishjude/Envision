import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, '../data/bloodlink.db');
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';


// Register new user
router.post('/register', async (req, res) => {
  const { email, password, role, profileData } = req.body;
  
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const db = new sqlite3.Database(dbPath);
    
    db.run(`
      INSERT INTO users (email, password, role)
      VALUES (?, ?, ?)
    `, [email, hashedPassword, role], function(err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
          res.status(400).json({ error: 'Email already exists' });
        } else {
          res.status(500).json({ error: err.message });
        }
        return;
      }
      
      const userId = this.lastID;
      
      // Create profile based on role
      if (role === 'donor' && profileData) {
        db.run(`
          INSERT INTO donors (user_id, name, blood_type, phone, address, latitude, longitude)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [userId, profileData.name, profileData.bloodType, profileData.phone, 
            profileData.address, profileData.latitude, profileData.longitude]);
      } else if (role === 'blood_bank' && profileData) {
        db.run(`
          INSERT INTO blood_banks (user_id, name, address, phone, latitude, longitude)
          VALUES (?, ?, ?, ?, ?, ?)
        `, [userId, profileData.name, profileData.address, profileData.phone,
            profileData.latitude, profileData.longitude]);
      }
      
      const token = jwt.sign({ userId, email, role }, JWT_SECRET, { expiresIn: '24h' });
      
      res.json({
        message: 'User registered successfully',
        token,
        user: { id: userId, email, role }
      });
    });
    
    db.close();
  } catch (error) {
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login user
router.post('/login', (req, res) => {
  const { email, password } = req.body;
  const db = new sqlite3.Database(dbPath);
  
  db.get(`
    SELECT id, email, password, role FROM users WHERE email = ?
  `, [email], async (err, user) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    
    try {
      const validPassword = await bcrypt.compare(password, user.password);
      
      if (!validPassword) {
        res.status(401).json({ error: 'Invalid credentials' });
        return;
      }
      
      const token = jwt.sign(
        { userId: user.id, email: user.email, role: user.role },
        JWT_SECRET,
        { expiresIn: '24h' }
      );
      
      res.json({
        message: 'Login successful',
        token,
        user: { id: user.id, email: user.email, role: user.role }
      });
    } catch (error) {
      res.status(500).json({ error: 'Login failed' });
    }
  });
  
  db.close();
});

// Verify token middleware
const verifyToken = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({ error: 'Access denied' });
  }
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Get current user profile
router.get('/profile', verifyToken, (req, res) => {
  const db = new sqlite3.Database(dbPath);
  const { userId, role } = req.user;
  
  if (role === 'donor') {
    db.get(`
      SELECT d.*, u.email FROM donors d
      JOIN users u ON d.user_id = u.id
      WHERE d.user_id = ?
    `, [userId], (err, profile) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json(profile);
    });
  } else if (role === 'blood_bank') {
    db.get(`
      SELECT bb.*, u.email FROM blood_banks bb
      JOIN users u ON bb.user_id = u.id
      WHERE bb.user_id = ?
    `, [userId], (err, profile) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json(profile);
    });
  } else {
    db.get(`
      SELECT id, email, role FROM users WHERE id = ?
    `, [userId], (err, profile) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json(profile);
    });
  }
  
  db.close();
});

export { router, verifyToken };
export default router;
