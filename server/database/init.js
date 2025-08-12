import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const dbPath = path.join(__dirname, '../data/bloodlink.db');

const db = new sqlite3.Database(dbPath);

const initializeDatabase = () => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Users table (for authentication)
      db.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT UNIQUE NOT NULL,
          password TEXT NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('patient', 'donor', 'blood_bank', 'admin')),
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Blood banks table
      db.run(`
        CREATE TABLE IF NOT EXISTS blood_banks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER,
          name TEXT NOT NULL,
          address TEXT NOT NULL,
          phone TEXT NOT NULL,
          latitude REAL,
          longitude REAL,
          is_active BOOLEAN DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id)
        )
      `);

      // Blood stock table
      db.run(`
        CREATE TABLE IF NOT EXISTS blood_stock (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          blood_bank_id INTEGER NOT NULL,
          blood_type TEXT NOT NULL CHECK(blood_type IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
          quantity INTEGER NOT NULL DEFAULT 0,
          expiry_date DATE,
          last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (blood_bank_id) REFERENCES blood_banks (id),
          UNIQUE(blood_bank_id, blood_type)
        )
      `);

      // Donors table
      db.run(`
        CREATE TABLE IF NOT EXISTS donors (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER,
          name TEXT NOT NULL,
          blood_type TEXT NOT NULL CHECK(blood_type IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
          phone TEXT NOT NULL,
          address TEXT,
          latitude REAL,
          longitude REAL,
          credits INTEGER DEFAULT 0,
          last_donation_date DATE,
          is_available BOOLEAN DEFAULT 1,
          notification_enabled BOOLEAN DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id)
        )
      `);

      // Blood requests table
      db.run(`
        CREATE TABLE IF NOT EXISTS blood_requests (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          patient_name TEXT NOT NULL,
          patient_phone TEXT NOT NULL,
          blood_type TEXT NOT NULL CHECK(blood_type IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
          quantity_needed INTEGER NOT NULL,
          urgency TEXT NOT NULL CHECK(urgency IN ('critical', 'urgent', 'moderate')),
          hospital_name TEXT,
          latitude REAL,
          longitude REAL,
          status TEXT DEFAULT 'active' CHECK(status IN ('active', 'fulfilled', 'cancelled')),
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Alerts table
      db.run(`
        CREATE TABLE IF NOT EXISTS alerts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          blood_request_id INTEGER,
          donor_id INTEGER,
          message TEXT NOT NULL,
          sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          response TEXT CHECK(response IN ('accepted', 'declined', 'no_response')),
          response_at DATETIME,
          FOREIGN KEY (blood_request_id) REFERENCES blood_requests (id),
          FOREIGN KEY (donor_id) REFERENCES donors (id)
        )
      `);

      // Donations table
      db.run(`
        CREATE TABLE IF NOT EXISTS donations (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          donor_id INTEGER NOT NULL,
          blood_bank_id INTEGER NOT NULL,
          blood_request_id INTEGER,
          quantity INTEGER NOT NULL,
          donation_date DATE NOT NULL,
          credits_earned INTEGER DEFAULT 10,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (donor_id) REFERENCES donors (id),
          FOREIGN KEY (blood_bank_id) REFERENCES blood_banks (id),
          FOREIGN KEY (blood_request_id) REFERENCES blood_requests (id)
        )
      `);

      // Insert sample data
      insertSampleData();
    });

    console.log('Database initialized successfully');
    resolve();
  });
};

const insertSampleData = () => {
  
  // Sample blood banks
  const bloodBanks = [
    {
      name: 'City General Hospital',
      address: '123 Medical Center Dr',
      phone: '+1 (555) 123-4567',
      latitude: 40.7128,
      longitude: -74.0060
    },
    {
      name: 'Metropolitan Blood Bank',
      address: '456 Health Plaza',
      phone: '+1 (555) 234-5678',
      latitude: 40.7589,
      longitude: -73.9851
    },
    {
      name: 'Community Blood Center',
      address: '789 Care Ave',
      phone: '+1 (555) 345-6789',
      latitude: 40.7505,
      longitude: -73.9934
    }
  ];

  // Sample donors
  const donors = [
    {
      name: 'Sarah Johnson',
      blood_type: 'O-',
      phone: '+1 (555) 111-2222',
      address: 'Downtown Area',
      latitude: 40.7580,
      longitude: -73.9855,
      credits: 150
    },
    {
      name: 'Michael Chen',
      blood_type: 'A+',
      phone: '+1 (555) 333-4444',
      address: 'Medical District',
      latitude: 40.7614,
      longitude: -73.9776,
      credits: 89
    },
    {
      name: 'Emma Rodriguez',
      blood_type: 'B-',
      phone: '+1 (555) 555-6666',
      address: 'City Center',
      latitude: 40.7549,
      longitude: -73.9840,
      credits: 203
    }
  ];

  const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  // Insert blood banks
  bloodBanks.forEach((bank, index) => {
    db.run(`
      INSERT OR IGNORE INTO blood_banks (name, address, phone, latitude, longitude)
      VALUES (?, ?, ?, ?, ?)
    `, [bank.name, bank.address, bank.phone, bank.latitude, bank.longitude], function(err) {
      if (!err) {
        const bloodBankId = this.lastID || index + 1;
        
        // Insert stock for each blood type
        bloodTypes.forEach(bloodType => {
          const quantity = Math.floor(Math.random() * 25);
          db.run(`
            INSERT OR IGNORE INTO blood_stock (blood_bank_id, blood_type, quantity)
            VALUES (?, ?, ?)
          `, [bloodBankId, bloodType, quantity]);
        });
      }
    });
  });

  // Insert donors
  donors.forEach(donor => {
    db.run(`
      INSERT OR IGNORE INTO donors (name, blood_type, phone, address, latitude, longitude, credits)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [donor.name, donor.blood_type, donor.phone, donor.address, donor.latitude, donor.longitude, donor.credits]);
  });
};

export { initializeDatabase, db };
