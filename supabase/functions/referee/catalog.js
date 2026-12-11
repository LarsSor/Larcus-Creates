// The referee's copy of the mine: the answer checker (js/judge.js), every
// prompt (js/prompts/*.js) and the big answer banks (js/banks/), read from the
// game's own website, so the server always uses exactly the rules the game
// shows. Loaded once, then kept in memory; a bank is fetched the first time a
// match needs it.
//
// Plain JavaScript, so the referee (Deno) and the tests (Node) both use it.

export function makeCatalog(site) {
  site = String(site).replace(/\/+$/, '');
  let ready = null;
  const banks = {};       // bank file -> Promise
  const cat = { judge: null, prompts: [], byQ: new Map(), files: {} };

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

  function load() {
    if (!ready) ready = (async () => {
      const page = await text('index.html');
      const files = [...page.matchAll(/<script src="(js\/prompts\/[^"]+\.js)"/g)].map(m => m[1]);
      if (!files.length) throw new Error('referee: no prompt files found in index.html');
      const win = { PROMPTS: [] };
      run(await text('js/judge.js'), win);
      for (const f of files) run(await text(f), win);
      run(await text('js/banks/index.js'), win);
      const J = win.MinedJudge;
      cat.judge = J;
      cat.prompts = win.PROMPTS.map(J.parse);
      cat.files = Object.assign({}, win.BANK_FILES || {});
      (win.BANK_PROMPTS || []).forEach(v => { cat.files[v[1]] = v[2]; cat.prompts.push(J.bankOnly(v[0], v[1])); });
      cat.prompts.forEach(p => cat.byQ.set(p.q, p));
      return cat;
    })().catch(e => { ready = null; throw e; });
    return ready;
  }

  // A prompt with its bank (if it has one) loaded.
  async function prompt(q) {
    await load();
    const pr = cat.byQ.get(q);
    if (!pr) return null;
    const file = cat.files[q];
    if (file && !pr.bank) {
      if (!banks[file]) banks[file] = text('js/banks/' + file + '.js').then(code => {
        run(code, { MINED_BANK: (bq, tiers) => cat.judge.addBank(cat.byQ.get(bq), tiers) });
      }).catch(e => { delete banks[file]; throw e; });
      await banks[file];
    }
    return pr;
  }

  // Is `text` an answer to prompt `q`? { tier: 0..4, name } or { tier: -1 }.
  async function check(q, typed) {
    const pr = await prompt(q);
    if (!pr) return { error: 'No such prompt' };
    const r = cat.judge.judge(pr, typed);
    return r.tier >= 0 ? { tier: r.tier, name: r.name } : { tier: -1, near: r.near ? r.near.name : null };
  }

  return { load, prompt, check, get prompts() { return cat.prompts; } };
}
