import express from 'express';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { sendSMSAlert } from '../services/smsService.js';

const dbPath = path.join(__dirname, '../data/bloodlink.db');

// Create blood request and send alerts
router.post('/emergency', async (req, res) => {
  const {
    patientName,
    patientPhone,
    bloodType,
    quantityNeeded,
    urgency,
    hospitalName,
    latitude,
    longitude
  } = req.body;
  
  const db = new sqlite3.Database(dbPath);
  
  try {
    // Create blood request
    const requestId = await new Promise((resolve, reject) => {
      db.run(`
        INSERT INTO blood_requests 
        (patient_name, patient_phone, blood_type, quantity_needed, urgency, hospital_name, latitude, longitude)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [patientName, patientPhone, bloodType, quantityNeeded, urgency, hospitalName, latitude, longitude], 
      function(err) {
        if (err) reject(err);
        else resolve(this.lastID);
      });
    });
    
    // Find nearby compatible donors
    const compatibleDonors = await new Promise((resolve, reject) => {
      const query = `
        SELECT 
          id, name, phone, blood_type, latitude, longitude,
          distance_sq
        FROM (
          SELECT 
            id, name, phone, blood_type, latitude, longitude,
            (
              (latitude - ?) * (latitude - ?) + 
              (longitude - ?) * (longitude - ?)
            ) as distance_sq
          FROM donors
          WHERE is_available = 1 
            AND notification_enabled = 1
            AND blood_type = ?
        ) d
        WHERE distance_sq <= 0.25
        ORDER BY distance_sq
        LIMIT 20
      `;
      
      db.all(query, [latitude, latitude, longitude, longitude, bloodType], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
    
    // Send SMS alerts to compatible donors
    const alertPromises = compatibleDonors.map(async (donor) => {
      const message = `URGENT: ${bloodType} blood needed at ${hospitalName}. Patient: ${patientName}. You are ${Math.round(Math.sqrt(donor.distance_sq) * 111 * 1000)}m away. Reply YES to help. BloodLink`;
      
      try {
        await sendSMSAlert(donor.phone, message);
        
        // Record alert in database
        return new Promise((resolve) => {
          db.run(`
            INSERT INTO alerts (blood_request_id, donor_id, message)
            VALUES (?, ?, ?)
          `, [requestId, donor.id, message], () => resolve(donor));
        });
      } catch (error) {
        console.error(`Failed to send SMS to ${donor.phone}:`, error);
        return null;
      }
    });
    
    const alertedDonors = (await Promise.all(alertPromises)).filter(Boolean);
    
    // Emit real-time update
    req.io.emit('emergency-alert', {
      requestId,
      bloodType,
      urgency,
      location: hospitalName,
      donorsAlerted: alertedDonors.length,
      timestamp: new Date().toISOString()
    });
    
    res.json({
      message: 'Emergency alert sent successfully',
      requestId,
      donorsAlerted: alertedDonors.length,
      donors: alertedDonors.map(d => ({
        id: d.id,
        name: d.name,
        phone: d.phone,
        bloodType: d.blood_type,
        distance: Math.round(Math.sqrt(d.distance_sq) * 111 * 1000) // meters
      }))
    });
    
  } catch (error) {
    console.error('Emergency alert error:', error);
    res.status(500).json({ error: 'Failed to send emergency alert' });
  } finally {
    db.close();
  }
});

// Get recent alerts
router.get('/recent', (req, res) => {
  const db = new sqlite3.Database(dbPath);
  
  const query = `
    SELECT 
      br.id,
      br.blood_type,
      br.urgency,
      br.hospital_name as location,
      br.created_at as timestamp,
      COUNT(a.id) as donors_alerted
    FROM blood_requests br
    LEFT JOIN alerts a ON br.id = a.blood_request_id
    WHERE br.created_at >= datetime('now', '-24 hours')
    GROUP BY br.id
    ORDER BY br.created_at DESC
    LIMIT 10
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

// Respond to alert
router.post('/respond', (req, res) => {
  const { alertId, response } = req.body;
  const db = new sqlite3.Database(dbPath);
  
  const query = `
    UPDATE alerts 
    SET response = ?, response_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;
  
  db.run(query, [response, alertId], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    
    res.json({
      message: 'Response recorded successfully',
      response
    });
  });
  
  db.close();
});

export default router;
