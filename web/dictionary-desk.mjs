import {dictionaryQuery,lookup} from './dictionary.mjs';

const $ = id => document.getElementById(id);
const words = new Map();
let current, pinned, loading=false, lastRequest=-Infinity;
function element(tag,value,cls) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.textContent = value;
  return el;
}
function action(label,onclick) {
  const button = element('button',label,'secondary');
  button.type='button';
  button.addEventListener('click',onclick);
  return button;
}

// A suggested word only fills the form. Even words from imported receipts
// require an explicit Look up before any third-party request.
export function prepareDefinition(term,code) {
  $('dictionary-tab').click();
  $('dictionary-word').value = term;
  $('dictionary-language').value = [...$('dictionary-language').options].some(option=>option.value===code) ? code : '';
  $('dictionary-code').value = code;
  updateLanguage();
  $('dictionary-status').textContent = 'Press Look up to send this word and language to FreeDictionaryAPI.com.';
  $('dictionary-word').focus({preventScroll:true});
  $('workspace-tabs').scrollIntoView({block:'start'});
}

function addRelated(container,source,code) {
  for (const [type,label] of [['synonyms','Similar words'],['antonyms','Opposites']]) {
    if (!source[type].length) continue;
    const group = element('div','','dictionary-links');
    group.append(element('strong',label));
    for (const word of source[type]) group.append(action(word,()=>prepareDefinition(word,code)));
    container.append(group);
  }
}

function card(value,isPinned) {
  const article = element('article','','definition');
  article.append(element('p',(isPinned?'Pinned':'Current')+' · '+value.language,'eyebrow'),element('h3',value.word));
  article.id = isPinned ? 'pinned-entry' : 'current-entry';
  const actions = element('div','','dictionary-links');
  if (isPinned) actions.append(action('Unpin',()=>{pinned=null;render();}));
  else actions.append(action(pinned?'Replace pinned word':'Pin to compare',()=>{
    pinned=current;
    render();
    $('dictionary-status').textContent='Look up a second word in any language to compare it with '+value.word+'.';
    $('dictionary-word').select();
  }));
  if (['en','es'].includes(value.code)) actions.append(action('Find related words',()=>{
    $('find-tab').click();
    $('language').value=value.code;
    $('query').value=value.word;
    $('mode').value='ml';
    $('pattern').disabled=false;
    $('pattern').value=$('topics').value='';
    $('status').textContent='Press Find words to search Datamuse for this term.';
    $('query').focus();
  }));
  const source = element('a','Wiktionary contributors');
  source.href=value.source;
  source.target='_blank';
  source.rel='noopener noreferrer';
  const licence = element('a','CC BY-SA 4.0');
  licence.href='https://creativecommons.org/licenses/by-sa/4.0/';
  const meta = element('p',value.count+(value.count===1?' sense · ':' senses · ')+new Date(value.capturedAt).toLocaleString()+' · ','helper');
  meta.append(source,' · ',licence);
  article.append(actions,meta);

  for(const [index,entry] of value.entries.entries()) {
    const group = element('details','');
    group.open = index===0;
    group.append(element('summary',entry.part+' · '+entry.senses.length));
    if (entry.ipa.length) {
      const sounds = element('div','','pronunciations');
      sounds.append(element('strong','Pronunciation (IPA)'));
      for (const sound of entry.ipa) sounds.append(element('span',sound));
      group.append(sounds);
    }
    const senses = element('ol','');
    for(const sense of entry.senses) {
      const item = element('li',sense.definition);
      for(const example of sense.examples) item.append(element('p',example,'usage'));
      addRelated(item,sense,value.code);
      senses.append(item);
    }
    group.append(senses);
    addRelated(group,entry,value.code);
    article.append(group);
  }
  return article;
}

function render() {
  const comparison = pinned && pinned !== current;
  $('jump-current').hidden = !comparison;
  $('dictionary-results').classList.toggle('side-by-side',!!comparison);
  $('dictionary-results').replaceChildren();
  if (comparison) $('dictionary-results').append(card(pinned,true));
  if (current) $('dictionary-results').append(card(current,current===pinned));
}

async function search(event) {
  event.preventDefault();
  if (loading) return;
  const status = $('dictionary-status');
  try {
    const query = dictionaryQuery($('dictionary-word').value,$('dictionary-language').value || $('dictionary-code').value);
    const cached = words.get(query.url);
    if (!cached && performance.now()-lastRequest < 1000) throw Error('Wait a moment before the next lookup.');
    loading=true;
    $('dictionary-search').disabled=true;
    status.textContent='Looking up '+query.term+'…';
    if (!cached) lastRequest = performance.now();
    const value = cached || await lookup(query);
    words.set(query.url,value);
    if (words.size>20) words.delete(words.keys().next().value);
    current=value;
    render();
    status.textContent='Showing '+value.word+' in '+value.language+(cached?' from this tab.':'.')+
      (pinned && pinned !== current ? ' Pinned words stay beside the new entry.' : ' Pin a word, then look up another to see them together.');
  } catch (error) {
    status.textContent=error.message+(current?' Previous definitions are unchanged.':'');
  } finally {
    loading=false;
    $('dictionary-search').disabled=false;
  }
}

function updateLanguage() {
  const custom = !$('dictionary-language').value;
  $('custom-code').hidden = !custom;
  $('dictionary-code').required = custom;
  $('dictionary-code').disabled = !custom;
}
$('dictionary-language').addEventListener('change',()=>{
  $('dictionary-code').value='';
  updateLanguage();
});
updateLanguage();
$('dictionary-form').addEventListener('submit',search);
for(const button of document.querySelectorAll('[data-define]')) {
  button.addEventListener('click',()=>prepareDefinition(button.dataset.define,button.lang));
}
function openDictionary() {
  if (location.hash==='#dictionary') {
    $('dictionary-tab').click();
    $('workspace-tabs').scrollIntoView({block:'start'});
  }
}
window.addEventListener('hashchange',openDictionary);
openDictionary();
