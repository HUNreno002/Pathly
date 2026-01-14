import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';

const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '../../data/pathly.db');
const dbDir = path.dirname(dbPath);

// Ensure data directory exists
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Adatbázis kapcsolódási hiba:', err.message);
  } else {
    console.log('Kapcsolódva az SQLite adatbázishoz');
  }
});

// Enable foreign keys
db.run('PRAGMA foreign_keys = ON');

export async function initializeDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Users table
      db.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          name TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Saved routes table
      db.run(`
        CREATE TABLE IF NOT EXISTS saved_routes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          origin_lat REAL NOT NULL,
          origin_lng REAL NOT NULL,
          origin_address TEXT,
          destination_lat REAL NOT NULL,
          destination_lng REAL NOT NULL,
          destination_address TEXT,
          mode TEXT NOT NULL,
          preferences TEXT,
          route_data TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);

      // User preferences table
      db.run(`
        CREATE TABLE IF NOT EXISTS user_preferences (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER UNIQUE NOT NULL,
          avoid_highways BOOLEAN DEFAULT 0,
          avoid_tolls BOOLEAN DEFAULT 0,
          avoid_ferries BOOLEAN DEFAULT 0,
          vehicle_type TEXT DEFAULT 'car',
          vehicle_height REAL,
          vehicle_weight REAL,
          vehicle_axle_weight REAL,
          default_mode TEXT DEFAULT 'car',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);

      // Search history table
      db.run(`
        CREATE TABLE IF NOT EXISTS search_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER,
          origin_lat REAL NOT NULL,
          origin_lng REAL NOT NULL,
          origin_address TEXT,
          destination_lat REAL NOT NULL,
          destination_lng REAL NOT NULL,
          destination_address TEXT,
          mode TEXT NOT NULL,
          searched_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  });
}

export default db;
