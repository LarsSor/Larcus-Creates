// Writes supabase/shop_items.sql: the Trading Post's price list, for the server.
// The server only sells what this list says, at these prices, so run this
// again (node tools/make_shop_sql.js) and paste the file into Supabase after
// changing items or prices in js/cosmetics.js.
const fs = require('fs'), path = require('path'), vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'cosmetics.js'), 'utf8');
const sandbox = { window: {}, localStorage: { getItem: () => null, setItem: () => {} }, JSON, Math };
vm.runInNewContext(src, sandbox);
const Cos = sandbox.window.Cosmetics;

const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const rows = Cos.ITEMS.map(it => '  (' + [q(it.cat), q(it.id), it.price ? it.price[0] : 'null', it.price ? it.price[1] : 'null'].join(', ') + ')');

const sql = `-- MINED: the Trading Post price list (made by tools/make_shop_sql.js from js/cosmetics.js; don't edit by hand).
-- Paste into Supabase: SQL Editor -> New query -> Run. Safe to run again after prices change.
-- tier: the ore it costs (0 Coal ... 4 Diamond), price: how many. Free items have neither.

create table if not exists public.shop_items (
  cat   text not null,
  id    text not null,
  tier  int check (tier between 0 and 4),
  price int check (price > 0),
  primary key (cat, id)
);
alter table public.shop_items enable row level security;   -- no policies: only the server's own functions read it
revoke all on table public.shop_items from anon, authenticated;

delete from public.shop_items;
insert into public.shop_items (cat, id, tier, price) values
${rows.join(',\n')};
`;
fs.writeFileSync(path.join(__dirname, '..', 'supabase', 'shop_items.sql'), sql);
console.log('supabase/shop_items.sql:', Cos.ITEMS.length, 'items');
