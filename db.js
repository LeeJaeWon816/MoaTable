'use strict';
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const db = new sqlite3.Database(path.join(__dirname, 'reservations.db'));

// Always wait for schema migration before inserting catalog restaurants or starting the server.
// This preserves existing restaurants and reservations (no DROP TABLE / DELETE).
function run(sql, args = []) {
  return new Promise((resolve, reject) => db.run(sql, args, function (err) {
    if (err) reject(err); else resolve({changes:this.changes,lastID:this.lastID});
  }));
}
function all(sql, args = []) {
  return new Promise((resolve, reject) => db.all(sql, args, (err, rows) => err ? reject(err) : resolve(rows)));
}

async function initializeDatabase() {
  await run(`CREATE TABLE IF NOT EXISTS restaurants (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, description TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    restaurant_id INTEGER, name TEXT, date TEXT, time TEXT,
    people INTEGER, status TEXT DEFAULT '예약 완료'
  )`);

  const restaurantCols = new Set((await all('PRAGMA table_info(restaurants)')).map(row => row.name));
  const restaurantExtra = {
    sido:'TEXT', sigungu:'TEXT', emd:'TEXT', address:'TEXT',
    category:'TEXT', phone:'TEXT', source:'TEXT', external_id:'TEXT',
    place_url:'TEXT', schedule:'TEXT', updated_at:'TEXT', lat:'REAL', lon:'REAL', hours_source:'TEXT', hours_checked_at:'TEXT'
  };
  // IMPORTANT: use await, not forEach/db.run without waiting. This fixes SQLITE_ERROR.
  for (const [name, type] of Object.entries(restaurantExtra)) {
    if (!restaurantCols.has(name)) {
      await run(`ALTER TABLE restaurants ADD COLUMN ${name} ${type}`);
    }
  }
  const reservationCols = new Set((await all('PRAGMA table_info(reservations)')).map(row => row.name));
  if (!reservationCols.has('status')) {
    await run("ALTER TABLE reservations ADD COLUMN status TEXT DEFAULT '예약 완료'");
  }

  // Catalog: actual merchant names + street addresses in public registries, not synthetic demo brands.
  // Legacy demo rows, if present in the DB, remain untouched to preserve historic bookings.
  const publicRestaurants=require('./real-seeds');
  const insert = `INSERT INTO restaurants
    (name,description,sido,sigungu,emd,address,category,phone,source,external_id,place_url,schedule,updated_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, 'registry', ?, ?, ?, datetime('now')
    WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE source='registry' AND external_id=?)`;
  for (const item of publicRestaurants) {
    const externalId='public-'+item.sido+'-'+item.sigungu+'-'+item.emd+'-'+item.name;
    await run(insert,[item.name,item.hours_note||'공개 등록 정보에서 상호·주소 확인. 영업 여부와 최신 시간은 업체 확인 필요',item.sido,item.sigungu,item.emd,item.address,item.category,'',externalId,item.place_url,item.schedule||null,externalId]);
    if(item.schedule){
      await run("UPDATE restaurants SET hours_source=COALESCE(hours_source,'공개 영업정보(등록 당시)'),hours_checked_at=COALESCE(hours_checked_at,datetime('now')) WHERE source='registry' AND external_id=? AND schedule IS NOT NULL",[externalId]);
    }
  }

}

db.ready = initializeDatabase();
module.exports = db;
