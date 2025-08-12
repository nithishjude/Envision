import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const dbPath = path.join(__dirname, '../data/bloodlink.db');

const simulateStockUpdates = (io) => {
  const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  
  // Simulate stock changes every 30 seconds
  setInterval(() => {
    const db = new sqlite3.Database(dbPath);
    
    // Get random blood bank and blood type
    db.get('SELECT COUNT(*) as count FROM blood_banks WHERE is_active = 1', [], (err, result) => {
      if (err || !result) {
        db.close();
        return;
      }
      
      const randomBankId = Math.floor(Math.random() * result.count) + 1;
      const randomBloodType = bloodTypes[Math.floor(Math.random() * bloodTypes.length)];
      
      // Get current stock
      db.get(`
        SELECT quantity FROM blood_stock 
        WHERE blood_bank_id = ? AND blood_type = ?
      `, [randomBankId, randomBloodType], (err, stock) => {
        if (err) {
          db.close();
          return;
        }
        
        const currentQuantity = stock ? stock.quantity : 0;
        let newQuantity = currentQuantity;
        
        // Simulate different scenarios
        const scenario = Math.random();
        
        if (scenario < 0.3) {
          // 30% chance: Blood used (decrease)
          newQuantity = Math.max(0, currentQuantity - Math.floor(Math.random() * 3) - 1);
        } else if (scenario < 0.5) {
          // 20% chance: New donation (increase)
          newQuantity = currentQuantity + Math.floor(Math.random() * 5) + 1;
        } else if (scenario < 0.7) {
          // 20% chance: Batch delivery (significant increase)
          newQuantity = currentQuantity + Math.floor(Math.random() * 10) + 5;
        }
        // 30% chance: No change
        
        if (newQuantity !== currentQuantity) {
          // Update database
          db.run(`
            INSERT OR REPLACE INTO blood_stock (blood_bank_id, blood_type, quantity, last_updated)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP)
          `, [randomBankId, randomBloodType, newQuantity], function(err) {
            if (!err) {
              // Emit real-time update
              io.emit('stock-updated', {
                bloodBankId: randomBankId,
                bloodType: randomBloodType,
                quantity: newQuantity,
                previousQuantity: currentQuantity,
                timestamp: new Date().toISOString()
              });
              
              // Check if stock is critical
              if (newQuantity <= 2 && currentQuantity > 2) {
                io.emit('critical-stock-alert', {
                  bloodBankId: randomBankId,
                  bloodType: randomBloodType,
                  quantity: newQuantity,
                  timestamp: new Date().toISOString()
                });
              }
            }
            db.close();
          });
        } else {
          db.close();
        }
      });
    });
    
  }, 30000); // Every 30 seconds
};

const simulateEmergencyRequests = (io) => {
  const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  const urgencyLevels = ['critical', 'urgent', 'moderate'];
  const hospitals = [
    'City General Hospital',
    'Metropolitan Medical Center',
    'Community Health Center',
    'Emergency Care Hospital',
    'Regional Medical Center'
  ];
  
  // Simulate emergency requests every 2-5 minutes
  const scheduleNextRequest = () => {
    const delay = (Math.random() * 180 + 120) * 1000; // 2-5 minutes
    
    setTimeout(() => {
      const db = new sqlite3.Database(dbPath);
      
      const bloodType = bloodTypes[Math.floor(Math.random() * bloodTypes.length)];
      const urgency = urgencyLevels[Math.floor(Math.random() * urgencyLevels.length)];
      const hospital = hospitals[Math.floor(Math.random() * hospitals.length)];
      
      // Create mock emergency request
      db.run(`
        INSERT INTO blood_requests 
        (patient_name, patient_phone, blood_type, quantity_needed, urgency, hospital_name, latitude, longitude)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        `Patient ${Math.floor(Math.random() * 1000)}`,
        `+1555${Math.floor(Math.random() * 9000000) + 1000000}`,
        bloodType,
        Math.floor(Math.random() * 3) + 1,
        urgency,
        hospital,
        40.7128 + (Math.random() - 0.5) * 0.1, // NYC area
        -74.0060 + (Math.random() - 0.5) * 0.1
      ], function(err) {
        if (!err) {
          io.emit('emergency-request', {
            id: this.lastID,
            bloodType,
            urgency,
            hospital,
            timestamp: new Date().toISOString()
          });
        }
      });
      
      db.close();
      scheduleNextRequest(); // Schedule next request
    }, delay);
  };
  
  scheduleNextRequest();
};

export {
  simulateStockUpdates,
  simulateEmergencyRequests
};
