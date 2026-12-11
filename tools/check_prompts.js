// Checks handwritten prompt files: every answer once, nothing in two tiers.
//   node tools/check_prompts.js js/prompts/r2      (a folder of prompt files)
const fs = require('fs'), path = require('path');
global.window = {}; require(path.resolve('js/judge.js'));
const J = window.MinedJudge, dir = process.argv[2] || 'js/prompts';
window.PROMPTS = [];
fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort().forEach(f => require(path.resolve(dir, f)));
let bad = 0; const seenQ = new Set();
for (const raw of window.PROMPTS) {
  const [cat, q] = raw; if (seenQ.has(q)) { console.log('DUPLICATE PROMPT', q); bad++; } seenQ.add(q);
  const where = {};
  raw.slice(2).forEach((tier, t) => String(tier).split(';').forEach(e => {
    const keys = new Set();   // one answer may list the same name twice (a plural): that's fine
    e.split('=').forEach(n => {
      const k = J.norm(n.trim()); if (!k) return;
      if (/[()]/.test(n)) { console.log(q + ': brackets in "' + n.trim() + '"'); bad++; }
      keys.add(k);
    });
    keys.forEach(k => (where[k] = where[k] || []).push(t));
  }));
  const dups = Object.entries(where).filter(([, ts]) => ts.length > 1);
  dups.forEach(([k, ts]) => { console.log(q + ': "' + k + '" listed ' + ts.length + 'x (tiers ' + ts.join(',') + ')'); bad++; });
  const p = J.parse(raw);
  console.log(cat.padEnd(18) + ' ' + q.padEnd(44) + ' ' + p.tiers.map(t => t.length).join('/'));
}
console.log(window.PROMPTS.length + ' prompts, ' + (bad ? bad + ' problems' : 'no problems'));
process.exit(bad ? 1 : 0);
