export const dictionaryBase = 'https://freedictionaryapi.com/api/v1/entries/';

export function dictionaryQuery(word, language) {
  const term = word.trim().normalize('NFC');
  const code = language.trim().toLowerCase();
  if (code==='all' || !/^[a-z]{2,3}$/.test(code)) throw Error('Enter a two or three letter language code, such as en or fr.');
  if (!term || term.length > 100 || !/[\p{L}\p{N}]/u.test(term) || /[\p{Cc}\\/?#]/u.test(term)) {
    throw Error('Enter a word or short expression of up to 100 characters, without search patterns or links.');
  }
  return {term, code, url:dictionaryBase + code + '/' + encodeURIComponent(term)};
}

const text = input => typeof input==='string' ? input.trim() : '';
const list = input => Array.isArray(input) ? input : [];
const strings = input => [...new Set(list(input).map(text).filter(Boolean))];
const relations = item => ({synonyms:strings(item?.synonyms),antonyms:strings(item?.antonyms)});
function flattenSenses(senses,depth=0) {
  if (depth > 8) return [];
  return list(senses).flatMap(s=>{
    const definition = text(s?.definition);
    const current = definition ? [{definition,examples:strings(s.examples),...relations(s)}] : [];
    return current.concat(flattenSenses(s?.subsenses,depth+1));
  });
}

// Only keep the facts we display. In particular, omit quotations and media.
export function dictionaryEntry(raw, query, now=new Date()) {
  if (!Array.isArray(raw?.entries)) throw Error('The dictionary returned an unexpected format.');
  if (!raw.entries.length) throw Error('No entry for that spelling and language. Check the case or try another language.');
  const entries = raw.entries.flatMap(row=>{
    if (!row || row.language?.code !== query.code || !text(row.language.name)) return [];
    const senses = flattenSenses(row.senses);
    if (!senses.length) return [];
    const ipa = list(row.pronunciations).filter(p=>p?.type==='ipa' && text(p.text))
      .map(p=>[text(p.text),...strings(p.tags)].join(' · '));
    return [{language:text(row.language.name),part:text(row.partOfSpeech)||'Other',
      ipa:[...new Set(ipa)],senses,...relations(row)}];
  });
  if (!entries.length) throw Error('No readable definitions in this language. Try another spelling.');
  const source = text(raw.source?.url);
  if (!source.startsWith('https://en.wiktionary.org/wiki/') ||
      raw.source?.license?.url?.replace?.(/\/$/,'') !== 'https://creativecommons.org/licenses/by-sa/4.0') {
    throw Error('Unable to verify the original dictionary source and licence.');
  }
  return {word:text(raw.word)||query.term,code:query.code,source,entries,
    language:entries[0].language,capturedAt:now.toISOString(),
    count:entries.reduce((n,row)=>n+row.senses.length,0)};
}

export async function lookup(query, fetcher=fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(()=>controller.abort(),15000);
  try {
    const response = await fetcher(query.url,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
    if (response.status===404) throw Error('No entry for that word and language. Check the case or try another spelling.');
    if (response.status===429) throw Error('Hourly dictionary limit reached. Try again after the next UTC hour.');
    if (!response.ok) throw Error('Dictionary returned HTTP '+response.status+'. Try again later.');
    const body = await response.text();
    if (body.length>4_000_000) throw Error('This entry is too large to show. Try a more specific term.');
    return dictionaryEntry(JSON.parse(body),query);
  } catch(error) {
    if (error.name==='AbortError') throw Error('Dictionary timed out. Try again later.');
    if (error instanceof SyntaxError || error instanceof TypeError) throw Error('Dictionary unavailable. Check your connection or try again later.');
    throw error;
  } finally { clearTimeout(timeout); }
}
