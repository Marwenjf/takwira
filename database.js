import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
export async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const key = await derive(password, salt, 64);
  return salt + ':' + key.toString('hex');
}
export async function matches(password, value) {
  const attempt = await hashPassword(password, value.split(':')[0]);
  return timingSafeEqual(Buffer.from(value), Buffer.from(attempt));
}

export function openDatabase(filename) {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('player','owner','admin')),
      home TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS pitches (
      id INTEGER PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users,
      name TEXT NOT NULL, area TEXT NOT NULL, address TEXT NOT NULL,
      lat REAL NOT NULL, lon REAL NOT NULL, size INTEGER NOT NULL,
      price INTEGER NOT NULL, opens INTEGER NOT NULL, closes INTEGER NOT NULL,
      photo TEXT NOT NULL, visible INTEGER DEFAULT 1, approved INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY, player INTEGER REFERENCES users, pitch INTEGER NOT NULL REFERENCES pitches,
      day TEXT NOT NULL, start INTEGER NOT NULL, end INTEGER NOT NULL CHECK (end > start),
      total INTEGER NOT NULL, canceled INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS schedule ON bookings(pitch,day,start,end) WHERE canceled=0;
    CREATE TRIGGER IF NOT EXISTS no_overlap BEFORE INSERT ON bookings
    WHEN EXISTS (SELECT 1 FROM bookings WHERE canceled=0 AND day=NEW.day
      AND (pitch=NEW.pitch OR player=NEW.player) AND start < NEW.end AND end > NEW.start)
    BEGIN SELECT RAISE(ABORT,'slot_taken'); END;
    CREATE TABLE IF NOT EXISTS favorites (
      uid INTEGER REFERENCES users, pitch INTEGER REFERENCES pitches, PRIMARY KEY(uid,pitch)
    );
  `);
  return db;
}

export async function initialize(db, demo, adminEmail, adminPassword) {
  if (demo && !db.prepare('SELECT 1 FROM users').get()) {
    const hash = await hashPassword(randomBytes(32).toString('hex'));
    const add = db.prepare('INSERT INTO users(name,email,password,role,home) VALUES (?,?,?,?,?)');
    const owner = add.run('Amine','owner@example.test',hash,'owner','').lastInsertRowid;
    add.run('Yassine','player@example.test',hash,'player','La Marsa');
    add.run('Salma','admin@example.test',hash,'admin','');
    const insert = db.prepare(`INSERT INTO pitches
      (owner,name,area,address,lat,lon,size,price,opens,closes,photo,approved)
      VALUES (?,?,?,?,?,?,?,?,420,1440,?,1)`);
    insert.run(owner,'Marsa Foot Club','La Marsa','Avenue de la Plage',36.884,10.329,5,80,'sea');
    insert.run(owner,'Arena Carthage','Carthage','Rue de Byrsa',36.861,10.319,6,90,'night');
    insert.run(owner,'Le Five Gammarth','La Marsa','Route de Gammarth',36.91,10.291,5,70,'sunset');
    insert.run(owner,'Lac Football Park','Les Berges du Lac','Rue du Lac Léman',36.844,10.269,7,110,'night');
    insert.run(owner,'Ariana Soccer','Ariana Ville','Avenue de la Liberté',36.867,10.19,6,85,'sunset');
    insert.run(owner,'Sousse Beach Foot','Sousse Médina','Boulevard de la Corniche',35.839,10.638,5,75,'sea');
  }
  if (!demo && !db.prepare("SELECT 1 FROM users WHERE role='admin'").get()) {
    if (!adminEmail || !adminEmail.includes('@') || !adminPassword || adminPassword.length < 12 || adminPassword.length > 128)
      throw Error('Définir ADMIN_EMAIL et ADMIN_PASSWORD (12 à 128 caractères) au premier démarrage, ou lancer npm run demo.');
    db.prepare("INSERT INTO users(name,email,password,role) VALUES ('Admin',?,?,'admin')")
      .run(adminEmail.trim().toLowerCase(),await hashPassword(adminPassword));
  }
}
