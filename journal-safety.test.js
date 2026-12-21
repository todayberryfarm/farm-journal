const assert=require('assert/strict'),vm=require('vm'),fs=require('fs'),{randomUUID}=require('crypto');
const html=fs.readFileSync(__dirname+'/index.html','utf8'),els={};
const el=id=>els[id]??=({value:'',style:{},handlers:{},textContent:'',disabled:false,classList:{remove(){},add(){}},addEventListener(t,f){this.handlers[t]=f;}});
let db=new Map(),backupFail=false,savePhotoFail=false,allow=true;
const photo='data:image/jpeg;base64,AAAA',oldPhoto='photo:entry:fake';
db.set(oldPhoto,photo);db.set('farm-journal-entries',JSON.stringify([{id:'fake',date:'2026-12-21',work:'가상 일지',photoKey:oldPhoto}]));db.set('farm-journal-pest',JSON.stringify([{id:'pest',date:'2026-12-21',house:'가상동',type:'가상예찰',photoKey:null}]));
const storage={get:async k=>db.has(k)?{key:k,value:db.get(k),shared:true}:null,set:async(k,v)=>{if(savePhotoFail&&k.startsWith('photo:'))return null;db.set(k,v);return {key:k,value:v,shared:true};}};
const c={FarmRecordSafety:require('./farm-record-safety.js'),crypto:{randomUUID},window:{storage},console,confirm:()=>allow,$:el,showToast(){},render(){},renderPestDiagram(){},renderPestHistory(){},loadWeatherMap:async()=>{},getSelectedTypes:()=>['기타'],updateBackupReminder(){},applyWeatherFromEntry:async()=>false,removeAutoPestRecordsFor:async()=>true,maybeAutoCreatePestRecord:async()=>null,detectPestType:()=>null,normalizeText:x=>x,learnVocabFromText:async()=>{},ALLOWED_EMAILS:['test@example.com'],sbSession:{email:'test@example.com'},ensureFreshSbSession:async()=>true,headers:()=>({}),SUPABASE_URL:'https://test.invalid',fetch:async(url,opt)=>{
 let rows=[],status=200;if(url.includes('/rpc/')){const p=JSON.parse(opt.body);if(db.get(p.p_key)!==p.p_expected)status=409;else{db.set(p.p_key,p.p_value);rows=[{key:p.p_key,value:p.p_value}];}}
 else if(opt.method==='POST'){rows=JSON.parse(opt.body);if(backupFail){status=403;rows=[];}else rows.forEach(r=>db.set(r.key,r.value));}
 return {ok:status===200,status,json:async()=>rows};
}};
vm.createContext(c);
const a=html.indexOf('function validPhotoKey'),b=html.indexOf('async function deleteEntry',a), start=html.indexOf("$('c-save').addEventListener('click', async () => {"),end=html.indexOf('function escapeHtml',start),f=html.indexOf('async function buildVerifiedJournalBackup'),g=html.indexOf('const BACKUP_META_KEY',f);
vm.runInContext(`let entries=[],pestRecords=[],entriesLoadOk=false,editingId='fake',pendingWorkPhotoData=null,photoRemoved=false;
const STORAGE_KEY='farm-journal-entries',PEST_KEY='farm-journal-pest',PEST_CONFIG_KEY='pest-config',WEATHER_KEY='weather',VOCAB_KEY='vocab',CUSTOM_TYPE_KEY='types',DDAY_KEY='dday',RECUR_TASKS_KEY='tasks',RECUR_DONE_KEY='done';
`+html.slice(a,b)+'\n'+html.slice(start,end)+'\n'+html.slice(f,g)+'\n;globalThis.api={entryGuard,pestGuard,loadEntries,buildVerifiedJournalBackup,editPhoto(v){editingId="fake";pendingWorkPhotoData=v},get entries(){return entries;}};',c);
(async()=>{
 await c.api.loadEntries();await c.api.pestGuard.load();
 const b=await c.api.buildVerifiedJournalBackup();assert.equal(b.photos[oldPhoto],photo);assert.equal(b.pestRecords.length,1);
 el('c-date').value='2026-12-21';el('c-work').value='수정 일지';el('c-note').value='';
 allow=false;await el('c-save').handlers.click();assert.equal(JSON.parse(db.get('farm-journal-entries'))[0].work,'가상 일지');
 allow=true;c.api.editPhoto('data:image/jpeg;base64,BBBB');savePhotoFail=true;await el('c-save').handlers.click();assert.equal(JSON.parse(db.get('farm-journal-entries'))[0].photoKey,oldPhoto);
 savePhotoFail=false;backupFail=true;await el('c-save').handlers.click();assert.equal(JSON.parse(db.get('farm-journal-entries'))[0].photoKey,oldPhoto);
 backupFail=false;await c.api.loadEntries();c.api.editPhoto('data:image/jpeg;base64,BBBB');await el('c-save').handlers.click();const next=JSON.parse(db.get('farm-journal-entries'))[0];assert.notEqual(next.photoKey,oldPhoto);assert.equal(db.get(oldPhoto),photo);assert.equal(db.get(next.photoKey),'data:image/jpeg;base64,BBBB');
 const h=[...db].find(([k])=>k.includes('record-history'));assert.equal(JSON.parse(h[1]).changes[0].before.photoKey,oldPhoto);
 const fresh=await c.api.buildVerifiedJournalBackup();assert.equal(fresh.photos[next.photoKey],'data:image/jpeg;base64,BBBB');
 db.delete(next.photoKey);await assert.rejects(()=>c.api.buildVerifiedJournalBackup(),/사진 원본/);
 console.log('PASS journal: edit confirmation, photo save failure blocks edit, history failure blocks edit, unique new photo preserves prior image, full backup contains work/pest/photos, missing photo fails verification.');
})().catch(e=>{console.error(e);process.exit(1);});
