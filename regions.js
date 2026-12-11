'use strict';
const fs=require('fs'); const path=require('path');
const file=path.join(__dirname,'data','regions.json');
const url='https://cdn.jsdelivr.net/gh/swuhalee/korea-regions-with-coords@main/full-korea-regions.json';
const FALLBACK={
 '서울특별시':{'강남구':['역삼동','삼성동','논현동','청담동','신사동','대치동'],'마포구':['서교동','동교동','합정동','공덕동'],'종로구':['청운동','관철동','혜화동'],'중구':['명동','소공동'],'송파구':['잠실동','문정동'],'서초구':['서초동','방배동'],'영등포구':['여의도동'],'강서구':['화곡동']},
 '부산광역시':{'해운대구':['우동','중동','좌동'],'부산진구':['부전동','전포동'],'수영구':['광안동'],'동래구':['온천동']},
 '대구광역시':{'중구':['동성로2가','삼덕동1가'],'수성구':['범어동','황금동'],'달서구':['상인동']},
 '인천광역시':{'연수구':['송도동','연수동'],'남동구':['구월동'],'부평구':['부평동']},
 '광주광역시':{'동구':['충장로1가'],'서구':['치평동'],'북구':['용봉동']},
 '대전광역시':{'유성구':['봉명동','궁동'],'서구':['둔산동'],'중구':['은행동']},
 '울산광역시':{'남구':['삼산동'],'중구':['성남동'],'북구':['호계동']},
 '세종특별자치시':{'세종시':['나성동','어진동','조치원읍','도담동']},
 '경기도':{'남양주시':['별내면','별내동','다산동','호평동','진접읍'],'의정부시':['의정부동','민락동','호원동'],'수원시 팔달구':['인계동','매산로1가'],'고양시 일산동구':['장항동','백석동'],'성남시 분당구':['정자동','서현동'],'화성시':['반송동','봉담읍'],'용인시 수지구':['풍덕천동'],'부천시':['상동','중동'],'안양시 동안구':['관양동'],'구리시':['수택동'],'양주시':['옥정동']},
 '강원특별자치도':{'춘천시':['효자동','석사동'],'강릉시':['교동','포남동'],'원주시':['무실동','단계동'],'속초시':['조양동']},
 '충청북도':{'청주시 흥덕구':['복대동','가경동'],'충주시':['연수동'],'제천시':['청전동']},
 '충청남도':{'천안시 서북구':['두정동','불당동'],'아산시':['배방읍','온천동'],'공주시':['신관동']},
 '전북특별자치도':{'전주시 완산구':['효자동1가','중화산동2가'],'군산시':['수송동'],'익산시':['영등동']},
 '전라남도':{'목포시':['상동'],'순천시':['조례동'],'여수시':['학동'],'나주시':['빛가람동']},
 '경상북도':{'포항시 북구':['죽도동'],'경주시':['황남동'],'구미시':['인동동'],'안동시':['옥동']},
 '경상남도':{'창원시 성산구':['상남동'],'김해시':['내동'],'진주시':['평거동'],'거제시':['고현동']},
 '제주특별자치도':{'제주시':['연동','노형동','애월읍','이도이동'],'서귀포시':['서귀동','중문동','성산읍']}
};
function convert(raw){
  const out={};
  if(raw && Array.isArray(raw.sido)){
    raw.sido.forEach(s=>{
      const cities={};
      function walk(n,parents=[]){
        const c=n.children||[];const town=c.filter(x=>['dong','eup','myeon'].includes(x.kind));
        if(town.length){cities[[...parents,n.name].join(' ')]=town.map(x=>x.name);}
        c.filter(x=>['si','gun','gu'].includes(x.kind)).forEach(x=>walk(x,[...parents,n.name]));
      }
      (s.children||[]).forEach(c=>walk(c));
      if(s.name==='세종특별자치시'&&!Object.keys(cities).length){cities['세종시']=(s.children||[]).map(x=>x.name);}
      out[s.name]=cities;
    });
  }else if(Array.isArray(raw)){
    raw.forEach(s=>{const n=s.adm_nm||s.name;out[n]={};(s.districts||[]).forEach(d=>out[n][d.adm_nm||d.name]=(d.towns||[]).map(t=>t.adm_nm||t.name))});
  }else throw Error('지원하지 않는 지역 정보');
  if(Object.keys(out).length<17)throw Error('지역 목록이 불완전합니다');
  return out;
}
let regions=FALLBACK; let mode='fallback';
try{regions=convert(JSON.parse(fs.readFileSync(file,'utf8')));mode='nationwide';}catch{}
async function refresh(){
 if(mode==='nationwide')return;
 try{
   const r=await fetch(url,{signal:AbortSignal.timeout(12000)});
   if(!r.ok)throw Error('HTTP '+r.status);
   const txt=await r.text(); const next=convert(JSON.parse(txt));
   fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,txt);
   regions=next;mode='nationwide';console.log('전국 읍면동 데이터 저장 완료');
 }catch(e){console.warn('전국 지역 데이터 다운로드 실패, 데모 지역 사용:',e.message)}
}
function all(){return {mode,regions,reference:'행정안전부 법정동 코드 기반 제3자 데이터(2026-02)'}}
function check(s,city,town){const valid=x=>/^[가-힣0-9 ]{2,40}$/.test(String(x||'').trim());return !!(regions[s]&&valid(city)&&valid(town));}
module.exports={all,refresh,check};
