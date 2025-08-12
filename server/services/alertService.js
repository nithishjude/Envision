import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import { sendSMSAlert, formatStockAlertMessage } from './smsService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const dbPath = path.join(__dirname, '../data/bloodlink.db');

const checkCriticalStock = (io) => {
  const db = new sqlite3.Database(dbPath);
  
  // Find blood types with critically low stock across all banks
  const query = `
    SELECT 
      bs.blood_type,
      SUM(bs.quantity) as total_quantity,
      COUNT(CASE WHEN bs.quantity = 0 THEN 1 END) as banks_out_of_stock,
      bb.name as blood_bank_name,
      bb.phone as blood_bank_phone
    FROM blood_stock bs
    JOIN blood_banks bb ON bs.blood_bank_id = bb.id
    WHERE bb.is_active = 1
    GROUP BY bs.blood_type
    HAVING total_quantity <= 10 OR banks_out_of_stock >= 2
  `;
  
  db.all(query, [], async (err, criticalStock) => {
    if (err || !criticalStock.length) {
      db.close();
      return;
    }
    
    for (const stock of criticalStock) {
      // Find donors with matching blood type
      const donorQuery = `
        SELECT id, name, phone, blood_type, latitude, longitude
        FROM donors
        WHERE blood_type = ? 
          AND is_available = 1 
          AND notification_enabled = 1
          AND (last_donation_date IS NULL OR last_donation_date <= date('now', '-56 days'))
        ORDER BY credits DESC
        LIMIT 50
      `;
      
      db.all(donorQuery, [stock.blood_type], async (err, donors) => {
        if (err || !donors.length) return;
        
        // Send stock alert to top donors
        const alertPromises = donors.slice(0, 10).map(async (donor) => {
          const message = formatStockAlertMessage(stock.blood_type, stock.blood_bank_name);
          
          try {
            await sendSMSAlert(donor.phone, message);
            
            // Log the alert
            console.log(`Stock alert sent to ${donor.name} (${donor.phone}) for ${stock.blood_type}`);
            
            return { donorId: donor.id, status: 'sent' };
          } catch (error) {
            console.error(`Failed to send stock alert to ${donor.phone}:`, error);
            return { donorId: donor.id, status: 'failed' };
          }
        });
        
        const results = await Promise.all(alertPromises);
        
        // Emit real-time update
        io.emit('stock-alert-sent', {
          bloodType: stock.blood_type,
          totalQuantity: stock.total_quantity,
          banksOutOfStock: stock.banks_out_of_stock,
          donorsAlerted: results.filter(r => r.status === 'sent').length,
          timestamp: new Date().toISOString()
        });
      });
    }
  });
  
  db.close();
};

const findCompatibleDonors = (bloodType, latitude, longitude, radiusKm = 0.5) => {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath);
    
    // Blood compatibility rules
    const compatibilityMap = {
      'A+': ['A+', 'A-', 'O+', 'O-'],
      'A-': ['A-', 'O-'],
      'B+': ['B+', 'B-', 'O+', 'O-'],
      'B-': ['B-', 'O-'],
      'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'], // Universal recipient
      'AB-': ['A-', 'B-', 'AB-', 'O-'],
      'O+': ['O+', 'O-'],
      'O-': ['O-'] // Universal donor
    };
    
    const compatibleTypes = compatibilityMap[bloodType] || [bloodType];
    const placeholders = compatibleTypes.map(() => '?').join(',');
    
    const query = `
      SELECT 
        id, name, phone, blood_type, latitude, longitude, credits,
        distance_km
      FROM (
        SELECT 
          id, name, phone, blood_type, latitude, longitude, credits,
          (
            6371 * acos(
              cos(radians(?)) * cos(radians(latitude)) * 
              cos(radians(longitude) - radians(?)) + 
              sin(radians(?)) * sin(radians(latitude))
            )
          ) as distance_km
        FROM donors
        WHERE blood_type IN (${placeholders})
          AND is_available = 1 
          AND notification_enabled = 1
          AND (last_donation_date IS NULL OR last_donation_date <= date('now', '-56 days'))
      ) d
      WHERE distance_km <= ?
      ORDER BY distance_km, credits DESC
      LIMIT 20
    `;
    
    const params = [latitude, longitude, latitude, ...compatibleTypes, radiusKm];
    
    db.all(query, params, (err, donors) => {
      if (err) {
        reject(err);
      } else {
        resolve(donors);
      }
      db.close();
    });
  });
};

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; // Distance in kilometers
};

export {
  checkCriticalStock,
  findCompatibleDonors,
  calculateDistance
};
