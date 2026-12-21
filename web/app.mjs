import {configureTextTools} from './text-desk.mjs';
import {prepareDefinition} from './dictionary-desk.mjs';
import {MODES,cleanInput,queryUrl,normalize,filterWords,compare,receipt,readReceipt,csv,fetchJson} from './model.mjs';
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
let config,current=null,pinned=null,saved=[],visible=[],busy=false,lastRequest=0;const cache=new Map(),parts={n:'noun',v:'verb',adj:'adjective',adv:'adverb',u:'other'};
function download(text,name,type='application/json'){const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
function inputs(){return {query:$('query').value,mode:$('mode').value,language:$('language').value,pattern:$('pattern').value,topics:$('topics').value};}
function toggleWord(word){const i=saved.findIndex(x=>x.word===word.word);if(i>=0)saved.splice(i,1);else if(saved.length<config.maximumShortlist)saved.push(word);else{$('status').textContent=`The shortlist holds ${config.maximumShortlist} words. Save it before starting another.`;return;}render();
}
function wordCard(r){const card=el('article',undefined,'word-card'),body=el('div');body.append(el('h3',r.word),el('p',[r.numSyllables===null?'Syllables not recorded':`${r.numSyllables} syllable${r.numSyllables===1?'':'s'}`,r.tags.filter(t=>parts[t]).map(t=>parts[t]).join(', ')||'Word class not recorded'].join(' · ')));
const kept=saved.some(x=>x.word===r.word);
card.classList.toggle('kept',kept);
const button=el('button',kept?'Remove':'Keep');
button.setAttribute('aria-label',button.textContent+' '+r.word);
button.addEventListener('click',()=>{
  const index=visible.indexOf(r);
  toggleWord(r);
  // Rebuilding the list must not send keyboard users back to the page header.
  $('words').children[index]?.querySelector('button')?.focus({preventScroll:true});
});
const define=el('button','Define');
define.type='button';
define.setAttribute('aria-label','Define '+r.word);
define.addEventListener('click',()=>prepareDefinition(r.word,current.query.language));
const actions=el('div',undefined,'word-actions');
actions.append(button,define);
card.append(body,actions);
return card;}
function renderSaved(){
  $('jump-saved').hidden=!saved.length;
  $('jump-saved').textContent='Shortlist ('+saved.length+')';
$('saved-count').textContent=saved.length;$('saved').replaceChildren(...saved.map(r=>{const li=el('li'),name=el('span',r.word),remove=el('button','×');remove.setAttribute('aria-label','Remove shortlisted '+r.word);remove.addEventListener('click',()=>{
  const i=saved.indexOf(r);
  toggleWord(r);
  const next=$('saved').children[Math.min(i,saved.length-1)];
  (next?.querySelector('button')||$('shortlist')).focus({preventScroll:true});
});
li.append(name,remove);return li;}));$('save-list').disabled=!saved.length;}
function renderCompare(){
  $('jump-overlap').hidden=!pinned||!current;
$('comparison').hidden=!pinned||!current;$('unpin').hidden=!pinned;$('pinned-title').textContent=pinned?`“${pinned.query.query}”`:'Two searches. Shared words.';$('pinned-note').textContent=pinned?`${MODES[pinned.query.mode]} · ${pinned.words.length} returned words. Run another search to compare.`:'Pin a result, then search something else to see what connects them.';if(!pinned||!current)return;const c=compare(pinned.words,current.words);$('comparison-note').textContent=`${c.both.length} shared words in the two returned lists. This is not a comparison of the complete vocabulary.`;for(const [id,words,title] of [['only-a',c.onlyA,'Only in pinned search'],['both',c.both,'In both'],['only-b',c.onlyB,'Only in current search']]){$(id+'-title').textContent=`${title} · ${words.length}`;$(id).replaceChildren(...words.slice(0,50).map(x=>el('span',x.word)));if(!words.length)$(id).append(el('p','None in these returned lists.'));if(words.length>50)$(id).append(el('p',`Showing 50 of ${words.length}.`));}}
function clearFilters(){
  for(const id of ['filter','syllables','part']) $(id).value='';
}
$('clear-filters').addEventListener('click',()=>{
  clearFilters();
  render();
  $('filter').focus();
});

// Count the syllable options that remain after the text and part-of-speech filters.
// Use the fields directly so manual entry, receipt import and buttons stay in sync.
function rhythm(words) {
  const groups=new Map();
  for(const {numSyllables:n} of words) {
    if(n!==null && n<=30) groups.set(n,(groups.get(n)||0)+1);
  }
  const beats=$('beats');
  beats.hidden=!groups.size;
  beats.replaceChildren();
  for(const [n,count] of [...groups].sort(([a],[b])=>a-b)) {
    const label=n+(n===1?' syllable':' syllables');
    const button=el('button',label);
    button.type='button';
    button.value=String(n);
    button.append(el('b',String(count)));
    button.setAttribute('aria-label',label+', '+count+(count===1?' word':' words'));
    button.setAttribute('aria-pressed',String($('syllables').value===button.value));
    button.addEventListener('click',()=>{
      $('syllables').value=$('syllables').value===button.value?'':button.value;
      render();
      beats.querySelector('button[value="'+n+'"]')?.focus({preventScroll:true});
    });
    beats.append(button);
  }
}
function render(){
  renderSaved();
  renderCompare();
  $('clear-filters').hidden=!['filter','syllables','part'].some(id=>$(id).value);
  if(!current)return;
  const text=$('filter').value, part=$('part').value, syllables=$('syllables').value;
  const candidates=filterWords(current.words,{text,part});
  rhythm(candidates);
  try {
    visible=filterWords(candidates,{syllables});
    $('syllables').removeAttribute('aria-invalid');
  } catch(e) {
    $('syllables').setAttribute('aria-invalid','true');
    $('count').textContent=e.message+' Previous results are unchanged.';
    $('export').disabled=true;
    return;
  }
  $('jump-words').hidden=false;
  $('jump-words').textContent='Results ('+visible.length+')';
  $('result-title').textContent=`${MODES[current.query.mode]} “${current.query.query}”`;$('count').textContent=`${visible.length} of ${current.words.length} returned words`;$('words').replaceChildren(...visible.map(wordCard));if(!visible.length){const empty=el('div',undefined,'empty');empty.append(el('h3','No words match these constraints.'),el('p','Try another meaning or loosen the spelling, syllable or word-class filter.'));$('words').append(empty);}$('pin').disabled=!current.words.length;$('export').disabled=!visible.length;$('receipt').disabled=false;}
async function search(){if(busy||!config)return;let query,url;try{query=cleanInput(inputs());url=queryUrl(query,config,location.href);}catch(e){$('status').textContent=e.message;return;}const cached=cache.get(url);if(!cached&&Date.now()-lastRequest<config.minimumRequestIntervalMs){$('status').textContent='Give Datamuse a moment before another search.';return;}busy=true;$('search').disabled=true;$('status').textContent='Finding words…';try{let result=cached;if(!result){lastRequest=Date.now();result={query,words:normalize(await fetchJson(url,config.timeoutMs)),capturedAt:new Date().toISOString()};cache.set(url,result);if(cache.size>config.cacheEntries)cache.delete(cache.keys().next().value);}current=result;clearFilters();$('status').textContent=`Datamuse · retrieved ${new Date(result.capturedAt).toLocaleString()}${cached?' · reused from this tab':''}. ${result.words.length===config.maxResults?'The configured result limit was reached. Narrow your query for other possibilities.':''}`;render();}catch(e){$('status').textContent=`Search could not finish: ${e.message} Previous results are unchanged.`;}finally{busy=false;$('search').disabled=false;}}
$('search-form').addEventListener('submit',e=>{e.preventDefault();search();});for(const id of ['filter','syllables'])$(id).addEventListener('input',render);$('part').addEventListener('change',render);$('mode').addEventListener('change',()=>{$('pattern').disabled=$('mode').value==='sp';});$('pin').addEventListener('click',()=>{pinned=current;renderCompare();});$('unpin').addEventListener('click',()=>{pinned=null;renderCompare();});$('clear-list').addEventListener('click',()=>{saved=[];render();});$('save-list').addEventListener('click',()=>download(csv(saved),'wordweave-shortlist.csv','text/csv;charset=utf-8'));$('export').addEventListener('click',()=>download(csv(visible),'wordweave-results.csv','text/csv;charset=utf-8'));$('receipt').addEventListener('click',()=>download(JSON.stringify(receipt(current),null,2),'wordweave-receipt.json'));$('import').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>2*1024*1024)throw Error('Choose a receipt under 2 MB.');current=readReceipt(JSON.parse(await f.text()));clearFilters();$('status').textContent=`Imported ${current.words.length} words captured ${new Date(current.capturedAt).toLocaleString()}. Nothing was uploaded.`;render();}catch(err){$('status').textContent=err.message+' Previous results are unchanged.';}e.target.value='';});
try{config=await fetchJson('./config.json',10000);configureTextTools(config.localText);config.maxResults=Math.max(1,Math.min(1000,Math.floor(Number(config.maxResults)||100)));config.timeoutMs=Math.max(1000,Math.min(30000,Number(config.timeoutMs)||15000));config.minimumRequestIntervalMs=Math.max(1000,Number(config.minimumRequestIntervalMs)||1000);config.maximumShortlist=Math.max(1,Math.min(1000,Number(config.maximumShortlist)||100));config.cacheEntries=Math.max(1,Math.min(100,Number(config.cacheEntries)||30));for(const p of config.presets||[]){if(typeof p.query!=='string'||!MODES[p.mode])continue;const b=el('button',p.label);b.type='button';b.addEventListener('click',()=>{$('query').value=p.query;$('mode').value=p.mode;$('pattern').disabled=p.mode==='sp';$('language').value='en';$('query').focus();$('status').textContent='Starting search filled in. Press Find words to send it.';});$('presets').append(b);}}catch(e){$('status').textContent='Configuration could not load. Reload to try again.';$('search').disabled=true;}
