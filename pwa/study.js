'use strict';
function study(VOCABULARY,store,writeLocal,pairs){
const LESSONS = {
  fa: [
    {id:'0',name:'ستایش'},
    {id:'1',name:'نیکی · همت'},
    {id:'2',name:'قاضی بُست'},
    {id:'3',name:'در امواج سند'},
    {id:'4',name:'درس آزاد'},
    {id:'5',name:'ذوق لطیف'},
    {id:'6',name:'پروردهٔ عشق · مردان واقعی'},
    {id:'7',name:'باران محبت'},
    {id:'8',name:'در کوی عاشقان'}
  ],
  en:[{id:'1',name:'Lesson 1'},{id:'2',name:'Lesson 2'}],
  ar:[{id:'1',name:'درس ۱'},{id:'2',name:'درس ۲'},{id:'3',name:'درس ۳'},{id:'4',name:'درس ۴'}]
};
const TYPES = {fa:{main:'واژه‌های اصلی',secondary:'واژه‌های فرعی',spelling:'مهم املایی',homophone:'هماوا'},en:{verb:'افعال مهم',noun:'اسامی مهم',adjective:'صفات مهم',measure:'Measure words',phrase:'قیود و عبارت‌ها'}};
TYPES.ar={main:'معجم',text:'واژه‌های متن',foot:'پاورقی',caption:'زیرنویس',verse:'آیات و عبارات مهم',synonym:'مترادف',antonym:'متضاد',plural:'جمع',singular:'مفرد',forms:'ماضی، مضارع و مصدر'};
const $=id=>document.getElementById(id);
const faNum=(n,d=0)=>new Intl.NumberFormat('fa-IR',{maximumFractionDigits:d}).format(n);
const LEVELS={easy:'آسان',medium:'متوسط',hard:'سخت'};
const SUBJECTS={fa:'فارسی',en:'انگلیسی',ar:'عربی ریاضی و تجربی'};
const AR_RELATIONS={synonym:'مترادف درست کدام است؟',antonym:'متضاد درست کدام است؟',plural:'جمع درست کدام است؟',singular:'مفرد درست کدام است؟',forms:'صورت درست فعل یا مصدر را انتخاب کن.'};
const STATUS={new:'مطالعه‌نشده',review:'نیاز به مرور',known:'یادگرفته‌شده'};
const ORDER={easy:0,medium:1,hard:2};
const STORAGE='vazheyar-v0.1.1-progress';
const readLocal=(k,f)=>store[k]??f;
let progress=readLocal(STORAGE,{});
if(!progress||Array.isArray(progress)||typeof progress!=='object')progress={};
let spellingStats=readLocal('vazheyar-v0.1.1-spelling',{attempts:0,correct:0,sum:0});
let examStats=readLocal('vocabulary-exam-v0.1.2',{fa:{attempts:0,sum:0},en:{attempts:0,sum:0}});
for(const subject of ['fa','en','ar'])if(!examStats[subject])examStats[subject]={attempts:0,sum:0};
const settings={subject:'fa',mode:'table',lesson:'all',category:'all',level:'all',review:'all',shuffle:false,spellLevel:'medium'};
let deck=[],cursor=0,flipped=false,spell=null,spellHistory=[],exam=null,examScopeOverride=null,toastTimer;
const randomize=arr=>{const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const norm=s=>String(s||'').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u064b-\u065f]/g,'').replace(/\u200c/g,' ').trim();
const splitGroup=s=>s.split(/\s+(?:\/|=|≠)\s+/).map(x=>x.trim()).filter(Boolean);
const lessonName=c=>LESSONS[c.subject].find(l=>l.id===c.lesson)?.name||'';
const cardStatus=id=>progress[id]?.status||'new';
const countLetters=s=>(s.match(/[A-Za-z]/g)||[]).length;
/* Intrinsic, non-overlapping difficulty. Longer/complex spelling, multiword
   phrases and grouped contrasts move upward; missing-letter proportion does
   not determine which pool the word belongs to. */
function spellingLevel(word){
  const letters=countLetters(word), words=word.trim().split(/\s+/).length;
  const complex=/(ough|eigh|tion|sion|phth|scious|scien|rh|xion|eous|eity|tious|gn|kn)/i.test(word);
  const score=letters+(words-1)*3+(complex?2:0);
  return score<=6?'easy':score<=12?'medium':'hard';
}
function cardLevel(c){
  if(c.subject==='ar'&&c.category==='verse')return 'hard';
  if(c.subject==='en'){
    const terms=splitGroup(c.front).filter(t=>countLetters(t)>1);
    const max=Math.max(0,...terms.map(t=>ORDER[spellingLevel(t)]));
    const complexity=max+(terms.length>=3?1:0);
    return ['easy','medium','hard'][Math.min(2,complexity)];
  }
  const len=norm(c.front).replace(/[^\u0600-\u06ff]/g,'').length;
  const complex=/[ثحخصضطظغقعذؤئء]/.test(c.front);
  if(c.category==='homophone') return len>=11||c.back.length>70?'hard':'medium';
  if(c.category==='spelling')return len>=10||complex?'hard':len>=6?'medium':'easy';
  const score=len+(complex?2:0)+(c.back.length>70?3:0)+(c.front.includes(' ')?2:0);
  return score<=6?'easy':score<=11?'medium':'hard';
}
const CARDS=VOCABULARY.map(c=>({...c,level:cardLevel(c)}));
const relTypes={syn:"مترادف",ant:"متضاد"};
const arTypes={...relTypes,plural:'جمع',singular:'مفرد',dual:'مفردِ مثنّی',bab:'باب فعل'};
let matching=false;
function matchView(){
 const active=settings.mode==='relations',box=$('matchBox');
 $('matchToggle').hidden=!active;
 box.hidden=!(active&&matching); $('categorySelect').disabled=$('reviewSelect').disabled=active&&matching; if(active&&matching)$('shuffleButton').hidden=true;
 $('matchToggle').textContent=matching?'بازگشت به فلش‌کارت':'آزمون کشیدنی  =  /  ≠';
 if(!active)matching=false;if(box.hidden)return;
 $('flashView').hidden=true;
 box.replaceChildren();
 const pool=pairs.filter(c=>c.subject===settings.subject&&['syn','ant'].includes(c.category)&&(settings.lesson==='all'||c.lesson===settings.lesson));
 const rows=[],used=new Set();
 for(const c of randomize(pool.filter(x=>x.category==='syn')).slice(0,3).concat(randomize(pool.filter(x=>x.category==='ant')).slice(0,3))){
 const a=c.back.split(' — ')[0].split(' / ')[0];
 if(used.has(norm(a))||used.has(norm(c.front)))continue;
 used.add(norm(a));used.add(norm(c.front));rows.push({...c,a})
 }
 function put(parent,tag,label){const el=document.createElement(tag);el.textContent=label;parent.append(el);return el}
 put(box,'p','واژه را بکش یا انتخاب کن و روی جای خالی بزن.  = مترادف     ≠ متضاد  •  '+(settings.lesson==='all'?'همهٔ درس‌ها':'درس '+faNum(settings.lesson)));
 const bank=put(box,'div',''),slots=[],chips=[],answers=[];
 let selected=null;
 const feedback=document.createElement('p');feedback.setAttribute('aria-live','polite');
 function paint(){
 feedback.textContent='';
 chips.forEach((b,i)=>{b.hidden=answers.includes(i);b.setAttribute('aria-pressed',String(selected===i))});
 slots.forEach((b,i)=>{b.textContent=rows[answers[i]]?.a||'···';b.className=''})
 }
 randomize(rows).forEach(r=>{
 const i=rows.indexOf(r),b=chips[i]=put(bank,'button',r.a);
 b.draggable=true;b.onclick=()=>{selected=i;paint()};
 b.ondragstart=e=>{e.dataTransfer.setData('text/plain',r.a);selected=i;paint()};
 b.ondragend=()=>{selected=null;paint()}
 });
 rows.forEach((r,i)=>{
 const line=put(box,'div','');line.className='matchLine';line.dir=settings.subject==='ar'?'rtl':'ltr';
 put(line,'b',r.front);put(line,'strong',r.category==='syn'?'=':'≠');
 const b=slots[i]=put(line,'button','···');
 b.ondragover=e=>e.preventDefault();
 b.onclick=b.ondrop=e=>{e.preventDefault();answers[i]=selected;selected=null;paint()}
 });
 box.append(feedback);
 put(box,'button','بررسی پاسخ‌ها').onclick=()=>{
 let n=0;
 slots.forEach((b,i)=>{const ok=answers[i]===i;n+=Number(ok);b.textContent=(ok?'✓ ':'✗ ')+(rows[answers[i]]?.a||'···');b.className=ok?'yes':'no'});
 feedback.textContent=faNum(n)+' از '+faNum(rows.length)+' درست'+(n===rows.length?' • آفرین!':' • برای برگرداندن واژه به بالا روی آن بزن.')
 };
 put(box,'button','دور تازه').onclick=matchView;
 paint()
}
$('matchToggle').onclick=()=>{matching=!matching;refresh()};

const BY_ID=new Map([...CARDS,...pairs].map(c=>[c.id,c]));
function scope({level=true,review=true}={}){
  return (settings.mode==='relations'?pairs:CARDS).filter(c=>c.subject===settings.subject
    &&(settings.lesson==='all'||c.lesson===settings.lesson)
    &&(settings.category==='all'||c.category===settings.category)
    &&(!level||settings.level==='all'||c.level===settings.level)
    &&(!review||settings.review==='all'||cardStatus(c.id)===settings.review));
}
function setOptions(el,items,value){
  el.replaceChildren();
  items.forEach(item=>{const option=document.createElement('option');option.value=item.id;option.textContent=item.name;el.append(option)});
  el.value=items.some(x=>x.id===value)?value:'all';
}
function levelPill(el,level){el.textContent=LEVELS[level];el.className='level-pill '+level}
function saveStatus(id,status){if(!BY_ID.has(id))return;if(status==='new')delete progress[id];else progress[id]={status,updated:Date.now()};writeLocal(STORAGE,progress)}
function showToast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2500)}
function renderFilters(){
  const lessons=LESSONS[settings.subject].map(l=>({...l,name:settings.subject==='fa'&&l.id!=='0'?'درس '+faNum(l.id)+' — '+l.name:l.name}));
  setOptions($('lessonSelect'),[{id:'all',name:'همهٔ درس‌ها'},...lessons],settings.lesson);
  setOptions($('categorySelect'),[{id:'all',name:'همهٔ دسته‌ها'},...Object.entries(settings.mode==='relations'?(settings.subject==="ar"?arTypes:relTypes):TYPES[settings.subject]).map(([id,name])=>({id,name}))],settings.category);
  $('levelSelect').value=settings.level;$('reviewSelect').value=settings.review;
  $('levelField').hidden=settings.mode==='relations'||['spelling','exam','stats'].includes(settings.mode);
  $('reviewField').hidden=!['table','flash','relations'].includes(settings.mode);
  $('shuffleButton').hidden=!['flash','relations'].includes(settings.mode);
  $('shuffleButton').classList.toggle('on',settings.shuffle);
  $('shuffleButton').setAttribute('aria-pressed',String(settings.shuffle));
  $('filterPanel').hidden=settings.mode==='exam'&&exam&&exam.phase!=='setup';
}
function renderNav(){
  document.querySelectorAll('[data-subject]').forEach(b=>{const active=b.dataset.subject===settings.subject;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
  document.querySelectorAll('[data-mode]').forEach(b=>{const active=b.dataset.mode===settings.mode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
  $('relTab').hidden=settings.subject==='fa';$('spellingTab').hidden=settings.subject!=='en';
  const subtitles={relations:'دستهٔ دلخواه را انتخاب کن. برای دیدن جواب روی کارت بزن.',
    table:'تمام واژه‌های انتخاب‌شده، درس‌به‌درس و دسته‌بندی‌شده.',
    flash:'مجموعهٔ موردنظرت را انتخاب کن و کارت‌ها را مرور کن.',
    spelling:'تمرین املای واژه‌ها با سطح‌بندی واقعی و نمرهٔ حرف‌به‌حرف.',
    exam:'آزمون تصادفی واژه‌ها و معنی‌ها، با سطح‌بندی تصاعدی.',
    stats:'میزان یادگیری و مرور درس‌های انتخاب‌شده.'
  };
  $('subjectContext').textContent=({fa:'پایه یازدهم · فارسی',en:'پایه یازدهم · Vision 2',ar:'پایه یازدهم · ریاضی و تجربی · ترم اول'})[settings.subject];
  $('tableAnswerHeading').textContent=settings.subject==='ar'?'معنی / پاسخ':settings.subject==='en'?'معنی':'معنی / همراه املایی';
  $('examIntroText').textContent=({fa:'از واژه‌ها، معنی‌ها، املایی‌ها و هماواها سؤال چندگزینه‌ای پاسخ بده.',en:'معنی درست واژه‌ها و عبارت‌ها را انتخاب کن.',ar:'ترجمه، مترادف، متضاد، مفرد، جمع و صرف فعل؛ گزینه‌های هر سؤال فقط از همان درس انتخاب می‌شوند.'})[settings.subject];
  $('pageTitle').textContent=settings.mode==='table'?'واژه‌های '+SUBJECTS[settings.subject]:{relations:'مترادف و متضاد '+SUBJECTS[settings.subject],flash:'فلش‌کارت '+SUBJECTS[settings.subject],spelling:'تمرین املای انگلیسی',exam:'آزمون '+SUBJECTS[settings.subject],stats:'پیشرفت من'}[settings.mode];
  $('pageSubtitle').textContent=subtitles[settings.mode];
  $('scopeCount').textContent=faNum(settings.mode==='exam'&&examScopeOverride?examScopeOverride.length:scope({level:!['spelling','exam','stats'].includes(settings.mode),review:['table','flash'].includes(settings.mode)}).length);
  ['table','flash','exam','spelling','stats'].forEach(m=>$(m+'View').hidden=m!==(settings.mode==='relations'?'flash':settings.mode));
}
function refresh({reset=true}={}){
  renderFilters();renderNav();
  if(settings.mode==='table')renderTable();
  else if(['flash','relations'].includes(settings.mode)){if(reset)buildDeck();else renderFlash()}
  else if(settings.mode==='spelling'){if(reset){spell=null;spellHistory=[]}renderSpell()}
  else if(settings.mode==='exam'){if(reset)exam=null;renderExam()}
  else renderStats();matchView();
}
function setSubject(subject){if(settings.subject===subject&&settings.mode==='table')return;Object.assign(settings,{subject,mode:'table',lesson:'all',category:'all',level:'all',review:'all'});$('searchBox').value='';exam=null;examScopeOverride=null;refresh()}
function setMode(mode){matching=false;if(mode==='relations'&&settings.subject==='fa')return;if(mode==='relations'||settings.mode==='relations')Object.assign(settings,{category:'all',review:'all',level:'all'});if(mode==='spelling'&&settings.subject!=='en')return;settings.mode=mode;exam=null;examScopeOverride=null;refresh()}
function selectedTableRows(){const q=norm($('searchBox').value);return scope().filter(c=>norm(c.front+' '+c.back).includes(q))}
function renderTable(){
  const rows=selectedTableRows(),body=$('tableBody');body.replaceChildren();
  $('searchCount').textContent=faNum(rows.length)+' کارت';
  $('tableEmpty').hidden=!!rows.length;
  const mastered=rows.filter(c=>cardStatus(c.id)==='known').length;
  $('tableSummary').textContent=faNum(rows.length)+' کارت · '+faNum(mastered)+' یادگرفته‌شده';
  const fragment=document.createDocumentFragment();
  rows.forEach(c=>{
    const row=document.createElement('tr');
    const word=document.createElement('td');word.textContent=c.front;word.className='table-word'+(c.subject==='en'?' en':'');
    const meaning=document.createElement('td');meaning.className='table-definition';meaning.textContent=c.back||'—';
    const context=document.createElement('td');const name=document.createElement('span');name.className='table-lesson';name.textContent=lessonName(c);const cat=document.createElement('span');cat.className='table-category';cat.textContent=TYPES[c.subject][c.category];context.append(name,cat);
    const level=document.createElement('td');const pill=document.createElement('span');levelPill(pill,c.level);level.append(pill);
    const statusCell=document.createElement('td');statusCell.className='status-cell';const btn=document.createElement('button');const st=cardStatus(c.id);btn.className='status-button '+st;btn.textContent=st==='known'?'✓':st==='review'?'↻':'·';btn.title=STATUS[st];btn.setAttribute('aria-label',c.front+'؛ '+STATUS[st]);
    btn.addEventListener('click',()=>{saveStatus(c.id,st==='new'?'known':st==='known'?'review':'new');renderTable()});statusCell.append(btn);
    row.append(word,meaning,context,level,statusCell);fragment.append(row);
  });body.append(fragment);
}
function buildDeck(cards=null){deck=cards?cards.slice():scope();if(settings.shuffle)deck=randomize(deck);cursor=0;flipped=false;renderFlash()}
function applyFlip(){$('flashCard').classList.toggle('flipped',flipped);$('flashCard').setAttribute('aria-pressed',String(flipped))}
function renderFlash(){
  const c=deck[cursor];$('flashCard').hidden=!c;$('flashEmpty').hidden=!!c;$('flashActions').hidden=!c;
  $('scopeCount').textContent=faNum(deck.length);
  $('cardCounter').textContent=faNum(c?cursor+1:0)+' / '+faNum(deck.length);
  $('cardProgress').style.width=(deck.length?(cursor+1)/deck.length*100:0)+'%';
  $('cardCategory').textContent=c?(arTypes[c.category]||TYPES[c.subject][c.category]):'';
  if(!c)return;
  $('frontLesson').textContent=lessonName(c);$('backLesson').textContent=lessonName(c);
  levelPill($('cardLevel'),c.level);
  $('cardPrompt').textContent=c.category==='dual'?'مفرد این مثنّی چیست؟':c.category==='bab'?'این فعل از کدام باب است؟':relTypes[c.category]?relTypes[c.category]+' این عبارت چیست؟':c.subject==='ar'&&AR_RELATIONS[c.category]?AR_RELATIONS[c.category]:c.category==='homophone'?'معنی هر واژه چیست؟':c.category==='spelling'?'واژهٔ مهم املایی':'معنی را به خاطر بیاور';
  $('cardFront').textContent=c.front;$('cardFront').className='card-word'+(c.subject==='en'?' en':'')+(c.front.length>36?' long':'');
  $('cardBackWord').textContent=c.front;$('cardBackWord').dir=c.subject==='en'?'ltr':'rtl';
  $('cardBack').textContent=c.back||'—';$('cardBack').className='card-answer'+(c.back.length>100?' long':'');
  $('cardStatus').textContent=STATUS[cardStatus(c.id)];applyFlip();
}
function move(delta){if(!deck.length)return;flipped=false;cursor=(cursor+delta+deck.length)%deck.length;renderFlash();$('flashCard').classList.remove('enter');void $('flashCard').offsetWidth;$('flashCard').classList.add('enter')}
function rate(status){const c=deck[cursor];if(!c)return;const next=deck[(cursor+1)%deck.length]?.id;saveStatus(c.id,status);showToast(status==='known'?'به یادگرفته‌شده‌ها اضافه شد.':'برای مرور دوباره ثبت شد.');if(settings.review!=='all'){deck=deck.filter(x=>cardStatus(x.id)===settings.review);cursor=Math.max(0,deck.findIndex(x=>x.id===next));flipped=false;renderNav();renderFlash()}else move(1)}
/* Spelling — every target belongs exclusively to a single intrinsic level. */
function spellingOptions(){
  return scope({level:false,review:false}).filter(c=>c.subject==='en'&&c.back.trim()).flatMap(c=>{
    const terms=splitGroup(c.front).filter(t=>countLetters(t)>1),meanings=splitGroup(c.back);
    return terms.map((word,i)=>({id:c.id+'-'+i,card:c,word,meaning:terms.length===meanings.length?meanings[i]:c.back,level:spellingLevel(word)}));
  });
}
function makeSpell(option){
  const chars=Array.from(option.word),positions=chars.flatMap((c,i)=>/[A-Za-z]/.test(c)?[i]:[]);
  /* At least one visible letter. Per-level masks differ, but the pools do not overlap. */
  const ratio={easy:.32,medium:.45,hard:.50}[option.level];
  const n=Math.min(positions.length-1,12,Math.max(1,Math.round(positions.length*ratio)));
  return {option,chars,missing:new Set(randomize(positions).slice(0,n)),inputs:[],submitted:false};
}
function renderSpell(){
  const options=spellingOptions(),pool=options.filter(o=>o.level===settings.spellLevel);
  for(const key of Object.keys(LEVELS))$('spell'+key[0].toUpperCase()+key.slice(1)+'Count').textContent=faNum(options.filter(o=>o.level===key).length);
  document.querySelectorAll('[data-spell-level]').forEach(b=>b.classList.toggle('active',b.dataset.spellLevel===settings.spellLevel));
  $('spellPanel').hidden=!pool.length;$('spellEmpty').hidden=!!pool.length;
  if(!pool.length)return;
  if(!spell){
    let remaining=pool.filter(x=>!spellHistory.includes(x.id));
    if(!remaining.length){spellHistory=[];remaining=pool}
    const option=remaining[Math.floor(Math.random()*remaining.length)];spellHistory.push(option.id);spell=makeSpell(option);
  }
  const board=$('letterBoard');board.replaceChildren();spell.inputs=[];
  let wordGroup=document.createElement('div');wordGroup.className='letter-word';board.append(wordGroup);
  spell.chars.forEach((c,i)=>{
    if(c===' '){wordGroup=document.createElement('div');wordGroup.className='letter-word';board.append(wordGroup);return}
    if(spell.missing.has(i)){
      const input=document.createElement('input');input.type='text';input.inputMode='text';input.autocomplete='off';input.autocapitalize='characters';input.spellcheck=false;input.maxLength=1;input.className='letter input';input.dir='ltr';input.dataset.position=i;
      const idx=spell.inputs.length;input.setAttribute('aria-label','حرف حذف‌شده '+faNum(idx+1));spell.inputs.push(input);wordGroup.append(input);
      input.addEventListener('focus',()=>input.select());
      input.addEventListener('input',()=>{input.value=input.value.replace(/[^A-Za-z]/g,'').slice(-1).toUpperCase();if(input.value&&spell.inputs[idx+1])spell.inputs[idx+1].focus()});
      input.addEventListener('keydown',e=>{if(e.key==='Backspace'&&!input.value&&idx>0){e.preventDefault();spell.inputs[idx-1].focus();spell.inputs[idx-1].value=''}if(e.key==='ArrowLeft'&&idx>0){e.preventDefault();spell.inputs[idx-1].focus()}if(e.key==='ArrowRight'&&spell.inputs[idx+1]){e.preventDefault();spell.inputs[idx+1].focus()}if(e.key==='Enter'){e.preventDefault();submitSpelling()}});
      input.addEventListener('paste',e=>{e.preventDefault();const p=(e.clipboardData?.getData('text')||'').replace(/[^A-Za-z]/g,'').toUpperCase();[...p].slice(0,spell.inputs.length-idx).forEach((letter,j)=>spell.inputs[idx+j].value=letter);spell.inputs[Math.min(spell.inputs.length-1,idx+p.length)]?.focus()});
    }else{const s=document.createElement('span');s.textContent=c.toUpperCase();s.className=/[A-Za-z]/.test(c)?'letter fixed':'letter-punctuation';wordGroup.append(s)}
  });
  $('spellLesson').textContent=lessonName(spell.option.card)+' · '+TYPES.en[spell.option.card.category];levelPill($('spellLevel'),spell.option.level);
  $('spellMeaning').textContent=spell.option.meaning;$('spellResult').hidden=true;$('spellSubmit').hidden=false;$('spellNext').hidden=true;
  $('spellSubtext').textContent=faNum(spell.inputs.length)+' حرف حذف‌شده · هر حرف '+faNum(100/spell.inputs.length,1)+'٪';
}
function submitSpelling(){
  if(!spell||spell.submitted)return;let correct=0;
  spell.inputs.forEach(i=>{const expected=spell.chars[Number(i.dataset.position)].toUpperCase(),ok=i.value.toUpperCase()===expected;if(ok)correct++;i.classList.add(ok?'correct':'incorrect');i.disabled=true;i.title=ok?'درست':'حرف صحیح: '+expected;i.setAttribute('aria-label',ok?'حرف صحیح '+expected:'اشتباه؛ حرف صحیح '+expected)});
  spell.submitted=true;const score=correct/spell.inputs.length*100;
  const result=$('spellResult');result.hidden=false;result.classList.toggle('partial',score<100);result.replaceChildren();
  const p=document.createElement('div');p.textContent=faNum(score,1)+'٪ — '+faNum(correct)+' از '+faNum(spell.inputs.length)+' حرف درست';result.append(p);
  if(score<100){const word=document.createElement('div');word.dir='ltr';word.textContent=spell.option.word;result.append(word)}
  spellingStats.attempts=(Number(spellingStats.attempts)||0)+1;spellingStats.sum=(Number(spellingStats.sum)||0)+score;spellingStats.correct=(Number(spellingStats.correct)||0)+(score===100?1:0);
  writeLocal('vazheyar-v0.1.1-spelling',spellingStats);$('spellSubmit').hidden=true;$('spellNext').hidden=false;$('spellNext').focus();
}
function nextSpelling(){spell=null;renderSpell();setTimeout(()=>spell?.inputs[0]?.focus(),50)}
/* EXAM. All correct answers and distractors come only from the user's bank. */
const uniqueStrings=values=>{const seen=new Set();return values.filter(v=>{const k=norm(v);if(!k||seen.has(k))return false;seen.add(k);return true})};
function pickDistractors(correct,candidates,n=3){return randomize(uniqueStrings(candidates).filter(x=>norm(x)!==norm(correct))).slice(0,n)}
function addOptions(question,others){
  const wrong=pickDistractors(question.correct,others,3);if(wrong.length<2)return null;
  return {...question,options:randomize([question.correct,...wrong])};
}
const FA_KNOWN=CARDS.filter(c=>c.subject==='fa'&&['main','secondary'].includes(c.category)&&c.back);
function exactDefinition(c){
  const same=FA_KNOWN.find(x=>x.lesson===c.lesson&&norm(x.front)===norm(c.front));
  return same?.back||FA_KNOWN.find(x=>norm(x.front)===norm(c.front))?.back||'';
}
function answerPool(c){return CARDS.filter(x=>x.subject===c.subject&&x.id!==c.id&&x.back&&x.category!=='spelling'&&x.category!=='homophone'&&(c.subject!=='ar'||(x.lesson===c.lesson&&!AR_RELATIONS[x.category])))}
const meaningParts=s=>norm(s).split(/[،؛\/]/).map(s=>s.trim()).filter(s=>s.length>1);
function meaningCandidates(correct,rows){
  /* Avoid options with an identical synonym/definition. */
  const original=new Set(meaningParts(correct));
  return rows.map(x=>x.back).filter(x=>!meaningParts(x).some(p=>original.has(p)));
}
function questionFor(c){
  if(!c.back.trim())return null;
  const base={cardId:c.id,level:c.level,lesson:lessonName(c),category:TYPES[c.subject][c.category]};
  if(c.subject==='ar'&&AR_RELATIONS[c.category]){
    const sameLesson=CARDS.filter(x=>x.subject==='ar'&&x.lesson===c.lesson&&x.id!==c.id);
    const forbidden=new Set([...splitGroup(c.back),c.front,c.back].map(norm));
    const candidates=[...sameLesson.filter(x=>x.category===c.category).map(x=>x.back),
      ...sameLesson.filter(x=>AR_RELATIONS[x.category]).flatMap(x=>[x.back,x.front]),
      ...sameLesson.filter(x=>['main','text','foot','caption'].includes(x.category)).map(x=>x.front)]
      .filter(x=>!/(مضارعِ|ماضیِ|مصدرِ)/.test(x)&&!splitGroup(x).some(p=>forbidden.has(norm(p)))&&x.length<85);
    return addOptions({...base,prompt:AR_RELATIONS[c.category],text:c.front,correct:c.back,kind:c.category},candidates);
  }
  if(c.subject==='fa'&&c.category==='homophone'){
    const components=c.back.split(' · ').map(s=>{const i=s.indexOf(':');return i>=0?{word:s.slice(0,i).trim(),meaning:s.slice(i+1).trim()}:null}).filter(Boolean);
    if(components.length>=2){
      const chosen=components[Math.floor(Math.random()*components.length)];
      const otherPair=components.filter(x=>x.word!==chosen.word).map(x=>x.word);
      const others=CARDS.filter(x=>x.subject==='fa'&&x.category==='homophone').flatMap(x=>splitGroup(x.front));
      const distractors=uniqueStrings([...otherPair,...pickDistractors(chosen.word,others,3)]).filter(x=>norm(x)!==norm(chosen.word)).slice(0,3);
      return {...base,prompt:'املای درست این معنی کدام است؟',text:chosen.meaning,correct:chosen.word,options:randomize([chosen.word,...distractors]),kind:'spelling'};
    }
  }
  if(c.subject==='fa'&&c.category==='spelling'){
    const definition=exactDefinition(c);
    const words=CARDS.filter(x=>x.subject==='fa'&&(x.category==='spelling'||x.category==='main'||x.category==='secondary')).map(x=>x.front);
    if(definition){const equivalents=new Set(FA_KNOWN.filter(x=>norm(x.back)===norm(definition)).map(x=>norm(x.front)));return addOptions({...base,prompt:'کدام واژه با این معنی مطابقت دارد؟',text:definition,correct:c.front,kind:'spelling'},words.filter(w=>!equivalents.has(norm(w))))}
    if(norm(c.front)!==norm(c.back)){
      /* Important-spelling pairs are not all synonyms; use the recorded pair
         rather than inventing a meaning for an ambiguous pair. */
      const equivalent=new Set(CARDS.filter(x=>x.subject==='fa'&&x.category==='spelling'&&norm(x.back)===norm(c.back)).map(x=>norm(x.front)));
      return addOptions({...base,prompt:'در فهرست املایی این درس، کدام واژه همراه این عبارت آمده است؟',text:c.back,correct:c.front,kind:'spelling'},words.filter(w=>!equivalent.has(norm(w))));
    }
    const current=new Set(CARDS.filter(x=>x.subject==='fa'&&x.lesson===c.lesson&&x.category==='spelling').map(x=>norm(x.front)));
    const other=CARDS.filter(x=>x.subject==='fa'&&x.category==='spelling'&&x.lesson!==c.lesson&&!current.has(norm(x.front))).map(x=>x.front);
    return addOptions({...base,prompt:'کدام عبارت در فهرست واژه‌های مهم املایی این درس آمده است؟',text:lessonName(c),correct:c.front,kind:'spelling'},other);
  }
  const rows=answerPool(c);
  const byCategory=rows.filter(x=>x.category===c.category);
  if(c.subject==='en'&&Math.random()<.35){
    const parts=new Set(meaningParts(c.back));
    const same=new Set(CARDS.filter(x=>x.subject==='en'&&meaningParts(x.back).some(p=>parts.has(p))).map(x=>norm(x.front)));
    return addOptions({...base,prompt:'کدام واژه یا عبارت انگلیسی این معنی را دارد؟',text:c.back,correct:c.front,kind:'meaning'},[...byCategory,...rows].filter(x=>!same.has(norm(x.front))).map(x=>x.front));
  }
  const candidates=meaningCandidates(c.back,byCategory);
  return addOptions({...base,prompt:'معنی درست کدام است؟',text:c.front,correct:c.back,kind:'meaning'},candidates.length>=3?candidates:meaningCandidates(c.back,rows));
}
function examPool(){return (examScopeOverride||scope({level:false,review:false})).filter(c=>c.back.trim())}
function makeExam(group,desired,count){
  const viable=group.map(c=>questionFor(c)).filter(Boolean);
  if(desired!=='progressive'){
    const list=desired==='all'?viable:viable.filter(q=>q.level===desired);
    return randomize(list).slice(0,count);
  }
  /* Take a balanced target allocation, then fill any shortages using other
     available levels. The final sequence always ascends in difficulty. */
  const targets={easy:Math.ceil(count/3),medium:Math.floor(count/3),hard:count-Math.ceil(count/3)-Math.floor(count/3)};
  const picked=[];
  for(const level of ['easy','medium','hard'])picked.push(...randomize(viable.filter(q=>q.level===level)).slice(0,targets[level]));
  if(picked.length<count){const used=new Set(picked.map(q=>q.cardId));picked.push(...randomize(viable.filter(q=>!used.has(q.cardId))).slice(0,count-picked.length))}
  return picked.sort((a,b)=>ORDER[a.level]-ORDER[b.level]);
}
function renderExam(){
  const phase=exam?.phase||'setup';
  $('examSetup').hidden=phase!=='setup';$('examQuestionView').hidden=phase!=='question';$('examResultView').hidden=phase!=='result';
  $('filterPanel').hidden=phase!=='setup';
  if(phase==='setup'){
    const pool=examPool();$('examAvailable').textContent=faNum(pool.length)+' کارت دارای معنی / پاسخ';
    $('examLevelCounts').replaceChildren();for(const level of ['easy','medium','hard']){const el=document.createElement('span');el.textContent=LEVELS[level]+' · '+faNum(pool.filter(c=>c.level===level).length);$('examLevelCounts').append(el)}
    const selection=$('examDifficulty').value;
    $('startExam').disabled=(selection==='all'||selection==='progressive'?pool:pool.filter(c=>c.level===selection)).length===0;
  }else if(phase==='question')renderExamQuestion();
  else renderExamResult();
}
function startExam(){
  const questions=makeExam(examPool(),$('examDifficulty').value,Number($('examCount').value));
  if(!questions.length){showToast('برای این مجموعه و سطح سؤال کافی نیست.');return}
  exam={phase:'question',questions,index:0,answers:[]};renderExam();
}
function renderExamQuestion(){
  const q=exam.questions[exam.index],answered=exam.answers[exam.index];
  $('examCounter').textContent='سؤال '+faNum(exam.index+1)+' از '+faNum(exam.questions.length);
  $('examBar').style.width=(exam.index+1)/exam.questions.length*100+'%';
  $('examScore').textContent=faNum(exam.answers.filter(a=>a.correct).length)+' پاسخ صحیح';
  $('examTopic').textContent=q.lesson+' · '+q.category;levelPill($('examQuestionLevel'),q.level);
  $('examQuestionPrompt').textContent=q.prompt;$('examQuestionText').textContent=q.text;
  $('examQuestionText').className=/^[A-Za-z]/.test(q.text)?'en':'';
  const options=$('answerOptions');options.replaceChildren();
  q.options.forEach((value,i)=>{
    const button=document.createElement('button');button.className='option';button.disabled=!!answered;
    const index=document.createElement('span');index.className='option-index';index.textContent=faNum(i+1);
    const text=document.createElement('span');text.className='option-text'+(/^[A-Za-z]/.test(value)?' en':'');text.textContent=value;
    button.append(index,text);button.addEventListener('click',()=>answerExam(value));
    if(answered){if(value===q.correct)button.classList.add('correct');else if(value===answered.selected)button.classList.add('incorrect')}
    options.append(button);
  });
  const feedback=$('examFeedback');feedback.hidden=!answered;
  if(answered){feedback.classList.toggle('incorrect',!answered.correct);feedback.textContent=answered.correct?'پاسخ درست!':'پاسخ صحیح: '+q.correct}
  $('examNext').disabled=!answered;$('examNext').textContent=exam.index===exam.questions.length-1?'نتیجهٔ آزمون':'سؤال بعدی';
}
function answerExam(value){
  if(!exam||exam.phase!=='question'||exam.answers[exam.index])return;
  const q=exam.questions[exam.index],correct=value===q.correct;
  exam.answers[exam.index]={selected:value,correct,question:q};
  if(!correct)saveStatus(q.cardId,'review');
  renderExamQuestion();
}
function nextExam(){if(!exam?.answers[exam.index])return;if(exam.index===exam.questions.length-1)finishExam();else{exam.index++;renderExamQuestion()}}
function finishExam(){
  if(!exam||exam.phase!=='question')return;
  /* Unanswered items are counted as wrong when a student ends early. */
  exam.answers=exam.questions.map((q,i)=>exam.answers[i]||{selected:'',correct:false,question:q});
  exam.phase='result';
  const score=exam.answers.filter(a=>a.correct).length/exam.questions.length*100;
  const stats=examStats[settings.subject];stats.attempts=(Number(stats.attempts)||0)+1;stats.sum=(Number(stats.sum)||0)+score;writeLocal('vocabulary-exam-v0.1.2',examStats);
  renderExam();
}
function renderExamResult(){
  const correct=exam.answers.filter(a=>a.correct).length,total=exam.questions.length,score=correct/total*100;
  $('examFinalScore').textContent=faNum(score,1)+'٪';$('examFinalTitle').textContent=score===100?'عالی! همهٔ پاسخ‌ها درست بود.':score>=70?'آفرین! یک قدم جلوتر رفتی.':'با مرور دوباره بهتر می‌شوی.';
  $('examFinalDescription').textContent=faNum(correct)+' پاسخ صحیح از '+faNum(total)+' سؤال';
  const missed=exam.answers.filter(a=>!a.correct);const list=$('examMissed');list.replaceChildren();
  missed.forEach(a=>{const row=document.createElement('div');row.className='missed-row';const q=document.createElement('strong');q.textContent=a.question.text;const answer=document.createElement('span');answer.textContent='پاسخ: '+a.question.correct;row.append(q,answer);list.append(row)});
  $('reviewMissed').disabled=!missed.length;
}
function reviewMissed(){
  if(!exam)return;const cards=[...new Set(exam.answers.filter(a=>!a.correct).map(a=>a.question.cardId))].map(id=>BY_ID.get(id)).filter(Boolean);
  if(!cards.length)return;settings.mode='flash';settings.review='all';renderFilters();renderNav();buildDeck(cards);exam=null;
}
function renderStats(){
  const cards=scope({level:false,review:false}),known=cards.filter(c=>cardStatus(c.id)==='known').length,review=cards.filter(c=>cardStatus(c.id)==='review').length;
  const es=examStats[settings.subject];
  const items=[['یادگرفته‌شده',known,'known',''],['نیاز به مرور',review,'review',''],['مطالعه‌نشده',cards.length-known-review,'',''],['آزمون‌های انجام‌شده',Number(es.attempts)||0,'',''],['میانگین آزمون',es.attempts?es.sum/es.attempts:0,'known','٪']];
  if(settings.subject==='en')items.push(['تمرین‌های املا',Number(spellingStats.attempts)||0,'',''],['میانگین املا',spellingStats.attempts?spellingStats.sum/spellingStats.attempts:0,'known','٪']);
  const grid=$('statGrid');grid.replaceChildren();items.forEach(([label,value,cls,suffix])=>{const box=document.createElement('div');box.className='stat-box '+cls;const number=document.createElement('strong');number.textContent=faNum(value,1)+suffix;const text=document.createElement('span');text.textContent=label;box.append(number,text);grid.append(box)});
  const list=$('lessonProgress');list.replaceChildren();LESSONS[settings.subject].filter(l=>settings.lesson==='all'||l.id===settings.lesson).forEach(l=>{const group=cards.filter(c=>c.lesson===l.id);if(!group.length)return;const count=group.filter(c=>cardStatus(c.id)==='known').length;const row=document.createElement('div');row.className='lesson-line';const name=document.createElement('span');name.textContent=l.name;const track=document.createElement('div');track.className='track';const fill=document.createElement('div');fill.className='fill';fill.style.width=count/group.length*100+'%';track.append(fill);const value=document.createElement('small');value.textContent=faNum(count)+' / '+faNum(group.length);row.append(name,track,value);list.append(row)});
}
document.querySelectorAll('[data-subject]').forEach(b=>b.addEventListener('click',()=>setSubject(b.dataset.subject)));
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
$('homeLink').addEventListener('click',e=>{e.preventDefault();setSubject('fa')});
$('progressButton').addEventListener('click',()=>setMode('stats'));
$('lessonSelect').addEventListener('change',e=>{settings.lesson=e.target.value;examScopeOverride=null;refresh()});
$('categorySelect').addEventListener('change',e=>{settings.category=e.target.value;examScopeOverride=null;refresh()});
$('levelSelect').addEventListener('change',e=>{settings.level=e.target.value;refresh()});
$('reviewSelect').addEventListener('change',e=>{settings.review=e.target.value;refresh()});
$('shuffleButton').addEventListener('click',()=>{settings.shuffle=!settings.shuffle;refresh()});
$('searchBox').addEventListener('input',renderTable);
$('tableFlash').addEventListener('click',()=>{const rows=selectedTableRows();settings.mode='flash';renderFilters();renderNav();buildDeck(rows)});
$('tableExam').addEventListener('click',()=>{examScopeOverride=selectedTableRows();settings.mode='exam';exam=null;refresh()});
$('flashCard').addEventListener('click',()=>{if(deck.length){flipped=!flipped;applyFlip()}});
$('prevButton').addEventListener('click',()=>move(-1));$('nextButton').addEventListener('click',()=>move(1));
$('reviewButton').addEventListener('click',()=>rate('review'));$('knownButton').addEventListener('click',()=>rate('known'));
document.querySelectorAll('[data-spell-level]').forEach(b=>b.addEventListener('click',()=>{settings.spellLevel=b.dataset.spellLevel;spell=null;spellHistory=[];renderSpell()}));
$('spellSubmit').addEventListener('click',submitSpelling);$('spellNext').addEventListener('click',nextSpelling);
$('examDifficulty').addEventListener('change',renderExam);$('examCount').addEventListener('change',renderExam);
$('startExam').addEventListener('click',startExam);$('examNext').addEventListener('click',nextExam);
$('endExam').addEventListener('click',()=>{if(confirm('آزمون تمام شود؟ سؤال‌های بی‌پاسخ غلط محسوب می‌شوند.'))finishExam()});
$('newExam').addEventListener('click',()=>{exam=null;renderExam()});$('reviewMissed').addEventListener('click',reviewMissed);
$('resetProgress').addEventListener('click',()=>{if(confirm('تمام پیشرفت‌ها و نمرات ذخیره‌شده پاک شوند؟')){progress={};spellingStats={attempts:0,correct:0,sum:0};examStats={fa:{attempts:0,sum:0},en:{attempts:0,sum:0},ar:{attempts:0,sum:0}};writeLocal(STORAGE,progress);writeLocal('vazheyar-v0.1.1-spelling',spellingStats);writeLocal('vocabulary-exam-v0.1.2',examStats);renderStats();showToast('پیشرفت پاک شد.')}});
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.target.tagName))return;
  if(settings.mode==='relations'&&matching)return;if(['flash','relations'].includes(settings.mode)){if(e.code==='Space'){e.preventDefault();if(deck.length){flipped=!flipped;applyFlip()}}if(e.key==='ArrowLeft'){e.preventDefault();move(1)}if(e.key==='ArrowRight'){e.preventDefault();move(-1)}}
  if(settings.mode==='exam'&&exam?.phase==='question'&&!exam.answers[exam.index]&&/^[1-4]$/.test(e.key)){const option=exam.questions[exam.index].options[Number(e.key)-1];if(option)answerExam(option)}
});
$('faCount').textContent=faNum(CARDS.filter(c=>c.subject==='fa').length);$('enCount').textContent=faNum(CARDS.filter(c=>c.subject==='en').length);
$('arCount').textContent=faNum(CARDS.filter(c=>c.subject==='ar').length);
document.body.classList.add('dark');
refresh();
}