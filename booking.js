'use strict';
// Korean local-calendar date booking clock. Google periods and manual schedules
// use the same weekly schedule. A closing time <= opening time means next day.
const minutes = t => {if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(t||''))return NaN;return (+t.slice(0,2))*60+(+t.slice(3,5));};
const format = m => String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
function daySegments(rule){
  if(!rule||rule.closed)return [];
  const a=minutes(rule.open),b=minutes(rule.close);
  if(!Number.isFinite(a)||!Number.isFinite(b))return [];
  const end=b<=a?b+1440:b;
  if(!rule.breakStart && !rule.breakEnd)return [[a,end]];
  if(!rule.breakStart || !rule.breakEnd)return [];
  let bs=minutes(rule.breakStart),be=minutes(rule.breakEnd);
  if(!Number.isFinite(bs)||!Number.isFinite(be))return [];
  if(bs<a)bs+=1440;
  if(be<=bs)be+=1440;
  if(bs<=a||be>=end||be<=bs)return [];
  return [[a,bs],[be,end]];
}
function mergedIntervals(schedule,date){
  const weekday=new Date(date+'T00:00:00Z').getUTCDay();
  const spans=[];
  for(const offset of [-1,0,1]){
    const rule=schedule[(weekday+offset+7)%7];
    for(const [a,b] of daySegments(rule))spans.push([a+offset*1440,b+offset*1440]);
  }
  spans.sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for(const p of spans){const last=merged.at(-1);if(last&&p[0]<=last[1])last[1]=Math.max(last[1],p[1]);else merged.push([...p]);}
  return merged;
}
function timesForDate(schedule,date,{duration=60,interval=30}={}){
  if(!Array.isArray(schedule)||schedule.length!==7)return [];
  const spans=mergedIntervals(schedule,date);
  const out=[];
  for(let m=0;m<1440;m+=interval){if(spans.some(([a,b])=>m>=a&&m+duration<=b))out.push(format(m));}
  return out;
}
function isValidRule(rule){
  if(!rule || typeof rule!=='object')return false;
  if(rule.closed)return true;
  if(!Number.isFinite(minutes(rule.open))||!Number.isFinite(minutes(rule.close)))return false;
  if(!!rule.breakStart!==!!rule.breakEnd)return false;
  if(rule.breakStart&&!daySegments(rule).length)return false;
  return true;
}
function validSchedule(schedule){return Array.isArray(schedule)&&schedule.length===7&&schedule.every(isValidRule)}
module.exports={timesForDate,daySegments,validSchedule,minutes};
