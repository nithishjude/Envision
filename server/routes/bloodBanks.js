import express from 'express';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, '../data/bloodlink.db');


// Get all blood banks with their stock
router.get('/', (req, res) => {
  const db = new sqlite3.Database(dbPath);
  
  const query = `
    SELECT 
      bb.id,
      bb.name,
      bb.address,
      bb.phone,
      bb.latitude,
      bb.longitude,
      bs.blood_type,
      bs.quantity,
      bs.last_updated
    FROM blood_banks bb
    LEFT JOIN blood_stock bs ON bb.id = bs.blood_bank_id
    WHERE bb.is_active = 1
    ORDER BY bb.name, bs.blood_type
  `;
  
  db.all(query, [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    // Group stock by blood bank
    const bloodBanks = {};
    rows.forEach(row => {
      if (!bloodBanks[row.id]) {
        bloodBanks[row.id] = {
          id: row.id,
          name: row.name,
          address: row.address,
          phone: row.phone,
          latitude: row.latitude,
          longitude: row.longitude,
          stock: {}
        };
      }
      
      if (row.blood_type) {
        bloodBanks[row.id].stock[row.blood_type] = row.quantity || 0;
      }
    });
    
    res.json(Object.values(bloodBanks));
  });
  
  db.close();
});

// Get blood banks by blood type
router.get('/search/:bloodType', (req, res) => {
  const { bloodType } = req.params;
  const db = new sqlite3.Database(dbPath);
  
  const query = `
    SELECT 
      bb.id,
      bb.name,
      bb.address,
      bb.phone,
      bb.latitude,
      bb.longitude,
      bs.quantity,
      bs.last_updated
    FROM blood_banks bb
    JOIN blood_stock bs ON bb.id = bs.blood_bank_id
    WHERE bb.is_active = 1 AND bs.blood_type = ? AND bs.quantity > 0
    ORDER BY bs.quantity DESC
  `;
  
  db.all(query, [bloodType], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    res.json(rows);
  });
  
  db.close();
});

// Update blood stock
router.put('/:id/stock', (req, res) => {
  const { id } = req.params;
  const { bloodType, quantity } = req.body;
  const db = new sqlite3.Database(dbPath);
  
  const query = `
    INSERT OR REPLACE INTO blood_stock (blood_bank_id, blood_type, quantity, last_updated)
    VALUES (?, ?, ?, CURRENT_TIMESTAMP)
  `;
  
  db.run(query, [id, bloodType, quantity], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    // Emit real-time update
    req.io.emit('stock-updated', {
      bloodBankId: id,
      bloodType,
      quantity,
      timestamp: new Date().toISOString()
    });
    
    res.json({ 
      message: 'Stock updated successfully',
      bloodBankId: id,
      bloodType,
      quantity
    });
  });
  
  db.close();
});

// Get blood bank statistics
router.get('/stats', (req, res) => {
  const db = new sqlite3.Database(dbPath);
  
  const queries = {
    totalBanks: 'SELECT COUNT(*) as count FROM blood_banks WHERE is_active = 1',
    totalUnits: 'SELECT SUM(quantity) as total FROM blood_stock',
    criticalStock: 'SELECT COUNT(*) as count FROM blood_stock WHERE quantity <= 5',
    todayRequests: `SELECT COUNT(*) as count FROM blood_requests 
                   WHERE DATE(created_at) = DATE('now')`
  };
  
  const stats = {};
  let completed = 0;
  
  Object.keys(queries).forEach(key => {
    db.get(queries[key], [], (err, row) => {
      if (!err) {
        stats[key] = row.count || row.total || 0;
      }
      completed++;
      
      if (completed === Object.keys(queries).length) {
        res.json(stats);
        db.close();
      }
    });
  });
});

export default router;
