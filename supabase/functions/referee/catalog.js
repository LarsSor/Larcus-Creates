// The referee's copy of the mine: the answer checker (js/judge.js), every
// prompt (whatever index.html loads: the prompt rotation in play) and the big
// answer banks (js/banks/), read from the game's own website, so the server
// always uses exactly the rules the game shows. Kept in memory; a bank is
// fetched the first time a match needs it.
//
// Every few minutes it reads the website again in the background, so a prompt
// change (even a new rotation) reaches live matches without a redeploy. Until
// the new copy is ready the old one keeps serving, and a match that started on
// the old prompts can still finish on them.
//
// Plain JavaScript, so the referee (Deno) and the tests (Node) both use it.

export const REFRESH_MS = 5 * 60 * 1000;

export function makeCatalog(site, refreshMs = REFRESH_MS) {
  site = String(site).replace(/\/+$/, '');
  let cur = null, old = null, loadedAt = 0, first = null, refreshing = null;

  // A file from the website (one more try if the download breaks off).
  async function text(path, tries = 3) {
    try {
      const r = await fetch(site + '/' + path, { headers: { 'cache-control': 'no-cache' } });
      if (!r.ok) throw new Error('referee: ' + path + ' -> ' + r.status);
      return await r.text();
    } catch (e) {
      if (tries <= 1) throw e;
      await new Promise(ok => setTimeout(ok, 300));
      return text(path, tries - 1);
    }
  }
  // Run one of the game's script files with a stand-in "window".
  function run(code, win) { new Function('window', 'globalThis', code)(win, win); return win; }

  // A fresh copy of everything, read from the website.
  async function build() {
    const page = await text('index.html');
    const files = [...page.matchAll(/<script src="(js\/prompts\/[^"]+\.js)"/g)].map(m => m[1]);
    if (!files.length) throw new Error('referee: no prompt files found in index.html');
    const win = { PROMPTS: [] };
    run(await text('js/judge.js'), win);
    for (const f of files) run(await text(f), win);
    // Whichever banks index the page loads (each prompt rotation has its own).
    const bm = page.match(/<script src="(js\/banks\/[^"]*index\.js)"/);
    run(await text(bm ? bm[1] : 'js/banks/index.js'), win);
    const J = win.MinedJudge;
    const c = { judge: J, prompts: win.PROMPTS.map(J.parse), byQ: new Map(), files: Object.assign({}, win.BANK_FILES || {}), banks: {} };
    (win.BANK_PROMPTS || []).forEach(v => { c.files[v[1]] = v[2]; c.prompts.push(J.bankOnly(v[0], v[1])); });
    c.prompts.forEach(p => c.byQ.set(p.q, p));
    return c;
  }

  // The current copy. The first call waits for it; later ones never wait,
  // they just start a background refresh when the copy is getting old.
  async function load() {
    if (!cur) {
      if (!first) first = build().then(c => { cur = c; loadedAt = Date.now(); return c; }).finally(() => { first = null; });
      return first;
    }
    if (Date.now() - loadedAt > refreshMs && !refreshing) {
      refreshing = build().then(c => { old = cur; cur = c; })
        .catch(() => { /* website unreachable: keep the copy we have, try again later */ })
        .finally(() => { loadedAt = Date.now(); refreshing = null; });
    }
    return cur;
  }

  // A prompt with its bank (if it has one) loaded: { c, pr } or null.
  async function find(q) {
    let c = await load(), pr = c.byQ.get(q);
    if (!pr && old && old.byQ.get(q)) { c = old; pr = old.byQ.get(q); }   // a match from before the refresh
    if (!pr) return null;
    const file = c.files[q];
    if (file && !pr.bank) {
      if (!c.banks[file]) c.banks[file] = text('js/banks/' + file + '.js').then(code => {
        run(code, { MINED_BANK: (bq, tiers) => c.judge.addBank(c.byQ.get(bq), tiers) });
      }).catch(e => { delete c.banks[file]; throw e; });
      await c.banks[file];
    }
    return { c, pr };
  }
  async function prompt(q) { const f = await find(q); return f ? f.pr : null; }

  // Is `text` an answer to prompt `q`? { tier: 0..4, name } or { tier: -1 }.
  async function check(q, typed) {
    const f = await find(q);
    if (!f) return { error: 'No such prompt' };
    const r = f.c.judge.judge(f.pr, typed);
    return r.tier >= 0 ? { tier: r.tier, name: r.name } : { tier: -1, near: r.near ? r.near.name : null };
  }

  return { load, prompt, check, get prompts() { return cur ? cur.prompts : []; } };
}
