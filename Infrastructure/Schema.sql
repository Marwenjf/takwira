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

CREATE TABLE IF NOT EXISTS pitch_formats (
  pitch INTEGER REFERENCES pitches, size INTEGER NOT NULL CHECK(size IN (5,6,7,8,11)),
  PRIMARY KEY(pitch,size)
);
INSERT OR IGNORE INTO pitch_formats SELECT id,size FROM pitches;
CREATE TABLE IF NOT EXISTS matches (
  booking INTEGER PRIMARY KEY REFERENCES bookings, size INTEGER NOT NULL,
  needed INTEGER NOT NULL DEFAULT 0 CHECK(needed BETWEEN 0 AND size-1),
  closed INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO matches(booking,size)
SELECT b.id,p.size FROM bookings b JOIN pitches p ON p.id=b.pitch WHERE b.player IS NOT NULL;

CREATE TABLE IF NOT EXISTS match_preferences (
  uid INTEGER PRIMARY KEY REFERENCES users, enabled INTEGER NOT NULL, format INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS invitations (
  booking INTEGER NOT NULL REFERENCES matches, uid INTEGER NOT NULL REFERENCES users,
  reason TEXT NOT NULL, joined INTEGER NOT NULL DEFAULT 0, unread INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(booking,uid)
);
CREATE INDEX IF NOT EXISTS inbox ON invitations(uid,booking);
CREATE INDEX IF NOT EXISTS player_schedule ON bookings(player,day) WHERE canceled=0;
CREATE TRIGGER IF NOT EXISTS no_overlap_participant BEFORE INSERT ON bookings
WHEN NEW.player IS NOT NULL AND EXISTS (
  SELECT 1 FROM invitations i JOIN bookings b ON b.id=i.booking
  WHERE i.uid=NEW.player AND i.joined=1 AND b.canceled=0 AND b.day=NEW.day
    AND b.start<NEW.end AND b.end>NEW.start)
BEGIN SELECT RAISE(ABORT,'slot_taken'); END;

CREATE TRIGGER IF NOT EXISTS cancel_match AFTER UPDATE OF canceled ON bookings
WHEN NEW.canceled=1
BEGIN
  UPDATE matches SET closed=1 WHERE booking=NEW.id;
  UPDATE invitations SET unread=joined WHERE booking=NEW.id;
END;

CREATE VIEW IF NOT EXISTS player_matches AS
  SELECT player uid,id booking FROM bookings WHERE canceled=0 AND player IS NOT NULL
  UNION ALL
  SELECT i.uid,i.booking FROM invitations i JOIN bookings b ON b.id=i.booking
  WHERE i.joined=1 AND b.canceled=0;

CREATE VIEW IF NOT EXISTS match_feed AS
  SELECT i.uid, i.booking, i.reason, i.joined, i.unread, b.day,b.start,b.end,b.canceled,
         m.size, m.closed, p.name,p.address,p.lat,p.lon,p.area,u.name organizer,
         m.needed - (SELECT count(*) FROM invitations j WHERE j.booking=i.booking AND j.joined=1) remaining,
         (u.active AND owner.active AND p.visible AND p.approved) available
  FROM invitations i JOIN matches m ON m.booking=i.booking JOIN bookings b ON b.id=i.booking
  JOIN pitches p ON p.id=b.pitch JOIN users u ON u.id=b.player JOIN users owner ON owner.id=p.owner;
