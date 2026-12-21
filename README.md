# Word Weave

A working Datamuse word-finding desk at https://coolcode.ca/wordweave/. Explore meaning, sound, rhymes, spelling patterns and word associations. Pin one search to compare its returned words with another; keep a shortlist and export the words you want. The separate **Text utilities** tab analyzes and transforms pasted text entirely in your browser.

<!-- coolcode:guide -->
Start with **ocean** and **Similar meaning**, then pin the search and try **river** to inspect shared words. **Spelling pattern** accepts * for any letters and ? for one letter, such as **t??k**. Syllable and word-class filters are local, so they make no additional API request. Comparisons describe only the returned lists, not the entire vocabulary. Your shortlist stays in this tab; download it before closing. Switch to **Text utilities** for word counts and frequency, spacing cleanup, case/slug conversion and Unicode inspection. Transformations preview beside the original; choose **Use output as original** only when you want to replace it.
Choose **Define** on any result or open **Dictionary**. Look up **sea** in English, pin it and compare **mer** in French. Compare individual senses, pronunciations and examples, then explore related words without losing either search. The dictionary accepts other ISO language codes and gives definitions in English.
<!-- /coolcode:guide -->

[Open Dictionary →](https://coolcode.ca/wordweave/#dictionary)

## Filtering a word list

After a search or receipt import, each syllable button shows how many returned words have that estimate after applying the text and part-of-speech filters. Choose a count to apply it, choose it again to remove it, or select **Clear filters**. Missing estimates and values outside the input range of 0 to 30 have no button. Words with missing estimates remain eligible when the syllable field is empty. All filtering happens locally and keeps the provider’s order.

Use the links below the search to jump to the results, a nonempty shortlist or a pinned comparison.

## Sources and interpretation

[Datamuse API](https://www.datamuse.com/api/) supplies the results. Its underlying sources include WordNet, OneLook dictionaries, the CMU pronouncing dictionary and Google Books Ngrams. The app requests word classes and syllable estimates (`md=ps`), and retains provider order. Scores have meaning only as a ranking within a query; they are not displayed as confidence or cross-query similarity.

English supports meaning, sound, spelling, rhymes, near rhymes, synonyms, antonyms, adjectives, nouns, associations and homophones. Spanish supports meaning, sound and spelling; the API's `rel_*` relationships are English-only. Syllable counts and word classes are provider estimates, sometimes ambiguous or absent. An empty response is an actual no-result state, distinct from a request failure.

CoolCode sends submitted word searches to the [Word Weave service](https://words.hackme.ca/) on Cloudflare Pages. Only the service adds the Datamuse key. The browser waits for an explicit search. A failed search leaves the last successful results visible.

## Multilingual dictionary

The Dictionary tab uses [FreeDictionaryAPI.com](https://freedictionaryapi.com/) through a public GET to `https://freedictionaryapi.com/api/v1/entries/{language}/{word}`. The request requires no key. English, French and Spanish entries were tested with the CoolCode origin on 12 December 2026. The provider lists a limit of 1,000 requests per IP per hour, resetting on the UTC hour. The app waits for an explicit lookup, permits one request at a time and reuses up to 20 recent results in tab memory. Errors, empty results and rate limits preserve the last good comparison.

Only the lookup term and language code go into the request, alongside ordinary network metadata. The browser omits credentials and referrer. Choosing a suggestion, opening a receipt or clicking **Define** simply fills the form. The visitor still chooses whether to submit. Dictionary lookups are separate from Datamuse results, receipts and local text utilities.

Reuse `web/dictionary.mjs` for language code, spelling, part of speech, IPA and regional labels, individual meanings, examples, synonyms and antonyms. Coverage varies. A shared spelling or similar definition does not establish exact translation equivalence. English and Spanish entries can be carried back to the Datamuse form. Source material is by [Wiktionary contributors](https://en.wiktionary.org/) via [FreeDictionaryAPI.com](https://freedictionaryapi.com/), licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The app selects and groups senses, omits quotations and media, and links each result to its original Wiktionary article. Keep the provider credit, licence and source links with any reuse.

## Datamuse connection

Both [CoolCode](https://coolcode.ca/wordweave/) and [Word Weave on Cloudflare](https://words.hackme.ca/) use the same Pages Function. It attaches the encrypted `DATAMUSE_API_KEY` binding to the upstream request as `k`. Keep it in Cloudflare Pages production settings. The GitHub Pages workflow builds static assets and never needs that credential.

The [official API notice](https://www.datamuse.com/api/) requires keys on **1 February 2027**. The daily allowance of 100,000 requests per key is shared across visitors. The browser has no anonymous fallback. See [deployment and recovery](docs/cloudflare-pages.md) for environment settings, tests and usage limits.

[Connection status](https://words.hackme.ca/api/health) exercises a fixed word lookup through the same server code as a search. Check the UTC time and status. It distinguishes a missing binding, authorization rejection, throttling and unavailable results. A successful response shows that a search with the configured binding worked. The provider does not report which account was charged.

## Local text utilities

The **Text utilities** tab makes no API calls. It provides word and unique-word counts, frequency CSV, line/paragraph counts, an adjustable reading-time estimate, UTF-8 bytes, UTF-16 units, Unicode code points and grapheme counts. Word segmentation uses the browser's `Intl.Segmenter` and the entered language tag, with a Unicode pattern fallback. Frequency groups NFC-normalized, locale-lowercased words; it is not linguistic stemming or full Unicode case folding.

Preview spacing cleanup, lower/upper/title/sentence case, camel/Pascal/snake/kebab case, Unicode or ASCII slugs, and NFC/NFD/NFKC/NFKD normalization. These are mechanical transformations: title case does not apply editorial rules; compatibility normalization can change the meaning of symbols; cleanup can remove indentation. The original remains available until explicitly replaced. The Unicode inspector labels invisible/control characters and shows the first configurable number of code points; it is not a complete Unicode-name database.

## Privacy and saved work

Submitting a search sends its text, pattern and topics through words.hackme.ca to Datamuse. Datamuse states that temporary query logs are discarded at the end of the following day. Filters, comparison and shortlist work in tab memory. No query is saved to localStorage. CSV and receipt JSON are explicit downloads; imports are processed locally and never uploaded. Text utilities stay local, including the language tag and transformation previews. The Pages adapter caches word-query responses at Cloudflare for one hour; it does not write application query logs or a database. Cloudflare and Datamuse may maintain their own operational logs. Save a receipt to preserve a returned list and its query/retrieval time. A fresh result can differ from an earlier one because provider data and rankings change.

## Expand or customize

Edit `web/config.json`:

```json
{
  "maxResults": 100,
  "presets": [{"label":"Coastal vocabulary","query":"ocean","mode":"ml"}],
  "backendEndpoint": "https://words.hackme.ca/api/words",
  "timeoutMs": 15000,
  "minimumRequestIntervalMs": 1000,
  "maximumShortlist": 100,
  "cacheEntries": 30,
  "localText": {
    "maximumCharacters": 100000,
    "frequencyLimit": 100,
    "readingWordsPerMinute": 200,
    "unicodePreviewLimit": 200
  }
}
```

Any number of presets can be added; visitors always have arbitrary query input. Modes are listed in `web/model.mjs`. The provider caps `maxResults` at 1,000. Local-text limits are editable (maximum 500,000 UTF-16 units, 1,000 frequency rows and 1,000 Unicode preview entries). Relative backend paths are allowed only on the current HTTPS origin; the Pages build uses `/api/words`. Other workload caps: 30-second requests, 1,000 shortlist entries, 100 cached requests, 2 MB receipt files. These limits are separate from initial presets. A new configuration does not invalidate a receipt with a valid old query. No data collector is needed: push code/config changes to `main`, and **Word Weave · Check and publish** tests and deploys. The public site does not poll for search results. A separate monitor checks the connection.

## Tests and build

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 scripts/build_pages.py  # Cloudflare Pages copy
```

Browser CI uses synthetic intercepted API fixtures for deterministic interaction/error tests, while deployment review verifies a real query separately. Tests check encoded arbitrary queries, relation/language validation, missing metadata, comparisons, hostile text, CSV safety, receipts and response failures. Additional tests cover Unicode counts, transformations, server-side authentication, origin checks, fixed upstream, response limits, cache isolation and the adapter burst guard. Static builds require no network or npm dependencies. Browser smoke checks cover all three tabs and prove that local text utilities make no word-service request.
