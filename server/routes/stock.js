import express from 'express';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const dbPath = path.join(__dirname, '../data/bloodlink.db');

// Get current stock levels across all blood banks
router.get('/levels', (req, res) => {
  const db = new sqlite3.Database(dbPath);
  
  const query = `
    SELECT 
      blood_type,
      SUM(quantity) as total_quantity,
      COUNT(CASE WHEN quantity = 0 THEN 1 END) as banks_out_of_stock,
      COUNT(CASE WHEN quantity <= 5 THEN 1 END) as banks_low_stock,
      COUNT(*) as total_banks
    FROM blood_stock
    GROUP BY blood_type
    ORDER BY blood_type
  `;
  
  db.all(query, [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    res.json(rows);
  });
  
  db.close();
});

// Get stock history for analytics
router.get('/history/:bloodBankId', (req, res) => {
  const { bloodBankId } = req.params;
  const { days = 7 } = req.query;
  
  const db = new sqlite3.Database(dbPath);
  
  // This would typically come from a stock_history table
  // For demo, we'll return mock historical data
  const mockHistory = [];
  const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  
  for (let i = parseInt(days); i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    
    bloodTypes.forEach(type => {
      mockHistory.push({
        date: date.toISOString().split('T')[0],
        blood_type: type,
        quantity: Math.floor(Math.random() * 25),
        blood_bank_id: bloodBankId
      });
    });
  }
  
  res.json(mockHistory);
  db.close();
});

// Update multiple stock levels at once
router.put('/bulk-update', (req, res) => {
  const { bloodBankId, stockUpdates } = req.body;
  const db = new sqlite3.Database(dbPath);
  
  db.serialize(() => {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO blood_stock (blood_bank_id, blood_type, quantity, last_updated)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
    `);
    
    stockUpdates.forEach(update => {
      stmt.run([bloodBankId, update.bloodType, update.quantity]);
    });
    
    stmt.finalize((err) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      
      // Emit real-time updates
      req.io.emit('bulk-stock-updated', {
        bloodBankId,
        updates: stockUpdates,
        timestamp: new Date().toISOString()
      });
      
      res.json({
        message: 'Stock levels updated successfully',
        updatedCount: stockUpdates.length
      });
    });
  });
  
  db.close();
});

// Get critical stock alerts
router.get('/critical', (req, res) => {
  const db = new sqlite3.Database(dbPath);
  
  const query = `
    SELECT 
      bb.name as blood_bank_name,
      bb.address,
      bb.phone,
      bs.blood_type,
      bs.quantity,
      bs.last_updated
    FROM blood_stock bs
    JOIN blood_banks bb ON bs.blood_bank_id = bb.id
    WHERE bs.quantity <= 5 AND bb.is_active = 1
    ORDER BY bs.quantity ASC, bs.blood_type
  `;
  
  db.all(query, [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    res.json(rows);
  });
  
  db.close();
});

export default router;
