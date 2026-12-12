import test from 'node:test';
import assert from 'node:assert/strict';
import {dictionaryQuery,dictionaryEntry,lookup} from '../web/dictionary.mjs';

const query=dictionaryQuery('mer','fr');
function example() {
  return {word:'mer',entries:[{
    language:{code:'fr',name:'French'},partOfSpeech:'noun',
    pronunciations:[{type:'ipa',text:'/mɛʁ/'}],
    senses:[{definition:'sea',examples:['La mer'],quotes:[{text:'not displayed'}],
      synonyms:['océan','océan'],subsenses:[{definition:'the ocean'}]}]
  }],source:{url:'https://en.wiktionary.org/wiki/mer',license:{url:'https://creativecommons.org/licenses/by-sa/4.0/'}}};
}
test('language and word form a single encoded dictionary request',()=>{
  assert.equal(dictionaryQuery(' océan ','FR').url,'https://freedictionaryapi.com/api/v1/entries/fr/oc%C3%A9an');
  assert.equal(dictionaryQuery('a b','sco').code,'sco');
  for (const term of ['', '..','//evil','a?other','a#fragment','a\\%','a'.repeat(101)]) {
    assert.throws(()=>dictionaryQuery(term,'en'));
  }
  assert.throws(()=>dictionaryQuery('cat','en/'));
});
test('parse entries by sense, preserve credit and omit quotations',()=>{
  const data=dictionaryEntry(example(),query);
  assert.equal(data.count,2);
  assert.equal(data.entries[0].ipa[0],'/mɛʁ/');
  assert.deepEqual(data.entries[0].senses[0].synonyms,['océan']);
  assert.equal(data.entries[0].senses[1].definition,'the ocean');
  assert.equal(JSON.stringify(data).includes('not displayed'),false);
  assert.equal(data.source,'https://en.wiktionary.org/wiki/mer');
});
test('missing, unexpected languages and unsafe attribution never render',()=>{
  const bad=example();
  for(const url of ['javascript:alert(1)','https://en.wiktionary.org.example/wiki/mer','https://en.wiktionary.org@other.example/wiki/mer']) {
    bad.source.url=url;
    assert.throws(()=>dictionaryEntry(bad,query),/original/);
  }
  assert.throws(()=>dictionaryEntry({entries:[]},query),/No entry/);
  assert.throws(()=>dictionaryEntry(example(),dictionaryQuery('mer','en')),/No readable/);
});
test('on-demand request omits credentials and referrer, distinguishes no match and rate limits',async()=>{
  const result=await lookup(query,async(url,options)=>{
    assert.equal(url,query.url);
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    return new Response(JSON.stringify(example()));
  });
  assert.equal(result.word,'mer');
  for(const [status,message] of [[404,/No entry/],[429,/limit/],[503,/HTTP 503/]]) {
    await assert.rejects(lookup(query,async()=>new Response('',{status})), message);
  }
});
