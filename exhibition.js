'use strict';
// Exhibition-only fallback; NEVER assert that these are the actual restaurant's hours.
// Only used when neither a source-backed schedule nor a manually saved schedule exists.
// Existing records and database schema are untouched. To disable, set enabled=false.
const fs=require('fs');
const path=require('path');
const booking=require('./booking');
const defaults={enabled:true,open:'11:00',close:'21:00',closedDays:[]};
let cfg={...defaults};
try {
  const raw=JSON.parse(fs.readFileSync(path.join(__dirname,'exhibition-settings.json'),'utf8'));
  if(raw && typeof raw==='object')cfg={...cfg,...raw};
} catch(err) {
  console.warn('[전시 모드] 설정을 읽지 못해 기본값을 사용합니다:',err.message);
}
const validClock=t=>Number.isFinite(booking.minutes(t));
if(typeof cfg.enabled!=='boolean'||!validClock(cfg.open)||!validClock(cfg.close)||!Array.isArray(cfg.closedDays)||
   !cfg.closedDays.every(d=>Number.isInteger(d)&&d>=0&&d<=6)){
  console.warn('[전시 모드] 설정 형식이 올바르지 않아 기본값을 사용합니다.');
  cfg=defaults;
}
// Sun=0 .. Sat=6, consistent with JavaScript getUTCDay()
const closed=new Set(cfg.closedDays);
const schedule=Array.from({length:7},(_,day)=>closed.has(day)?{closed:true}:{open:cfg.open,close:cfg.close});
module.exports={enabled:cfg.enabled,schedule};
