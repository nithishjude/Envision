import express from 'express';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const dbPath = path.join(__dirname, '../data/bloodlink.db');

// Get all donors
router.get('/', (req, res) => {
  const db = new sqlite3.Database(dbPath);
  
  const query = `
    SELECT 
      id, name, blood_type, phone, address, 
      latitude, longitude, credits, last_donation_date,
      is_available, notification_enabled, created_at
    FROM donors
    WHERE is_available = 1
    ORDER BY credits DESC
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

// Get donors by location and blood type
router.get('/nearby', (req, res) => {
  const { lat, lng, bloodType, radius = 0.5 } = req.query;
  const db = new sqlite3.Database(dbPath);
  
  // Simple distance calculation (for demo purposes)
  // In production, use proper geospatial queries
  const query = `
    SELECT 
      id, name, blood_type, phone, address,
      latitude, longitude, credits, last_donation_date,
      distance_sq
    FROM (
      SELECT 
        id, name, blood_type, phone, address,
        latitude, longitude, credits, last_donation_date,
        (
          (latitude - ?) * (latitude - ?) + 
          (longitude - ?) * (longitude - ?)
        ) as distance_sq
      FROM donors
      WHERE is_available = 1 
        AND notification_enabled = 1
        AND blood_type = ?
    ) d
    WHERE distance_sq <= ?
    ORDER BY distance_sq
  `;
  
  const radiusSq = radius * radius;
  
  db.all(query, [lat, lat, lng, lng, bloodType, radiusSq], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    // Calculate actual distance and add to results
    const donors = rows.map(donor => ({
      ...donor,
      distance: Math.sqrt(donor.distance_sq) * 111, // Rough km conversion
      distance_sq: undefined
    }));
    
    res.json(donors);
  });
  
  db.close();
});

// Register new donor
router.post('/register', (req, res) => {
  const {
    name, bloodType, phone, address,
    latitude, longitude
  } = req.body;
  
  const db = new sqlite3.Database(dbPath);
  
  const query = `
    INSERT INTO donors (name, blood_type, phone, address, latitude, longitude)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  
  db.run(query, [name, bloodType, phone, address, latitude, longitude], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    res.json({
      message: 'Donor registered successfully',
      donorId: this.lastID
    });
  });
  
  db.close();
});

// Update donor credits
router.put('/:id/credits', (req, res) => {
  const { id } = req.params;
  const { credits } = req.body;
  const db = new sqlite3.Database(dbPath);
  
  const query = `
    UPDATE donors 
    SET credits = credits + ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;
  
  db.run(query, [credits, id], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    res.json({
      message: 'Credits updated successfully',
      creditsAdded: credits
    });
  });
  
  db.close();
});

// Record donation
router.post('/:id/donate', (req, res) => {
  const { id } = req.params;
  const { bloodBankId, quantity = 1, requestId } = req.body;
  const db = new sqlite3.Database(dbPath);
  
  db.serialize(() => {
    // Record donation
    db.run(`
      INSERT INTO donations (donor_id, blood_bank_id, blood_request_id, quantity, donation_date)
      VALUES (?, ?, ?, ?, DATE('now'))
    `, [id, bloodBankId, requestId, quantity]);
    
    // Update donor credits and last donation date
    db.run(`
      UPDATE donors 
      SET credits = credits + ?, last_donation_date = DATE('now'), updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [quantity * 10, id]); // 10 credits per unit
    
    // Update blood bank stock
    db.get(`
      SELECT blood_type FROM donors WHERE id = ?
    `, [id], (err, donor) => {
      if (!err && donor) {
        db.run(`
          UPDATE blood_stock 
          SET quantity = quantity + ?, last_updated = CURRENT_TIMESTAMP
          WHERE blood_bank_id = ? AND blood_type = ?
        `, [quantity, bloodBankId, donor.blood_type]);
        
        // Emit real-time update
        req.io.emit('donation-recorded', {
          donorId: id,
          bloodBankId,
          bloodType: donor.blood_type,
          quantity,
          timestamp: new Date().toISOString()
        });
      }
    });
  });
  
  res.json({
    message: 'Donation recorded successfully',
    creditsEarned: quantity * 10
  });
  
  db.close();
});

export default router;
