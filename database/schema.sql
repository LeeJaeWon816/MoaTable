CREATE TABLE restaurants (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, description TEXT
  , sido TEXT, sigungu TEXT, emd TEXT, address TEXT, category TEXT, phone TEXT, source TEXT, external_id TEXT, place_url TEXT, schedule TEXT, updated_at TEXT, lat REAL, lon REAL, hours_source TEXT, hours_checked_at TEXT);

CREATE TABLE reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id INTEGER, name TEXT, date TEXT, time TEXT,
    people INTEGER, status TEXT DEFAULT '예약 완료'
  );