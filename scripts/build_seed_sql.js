/**
 * js/seed_data.js থেকে স্বয়ংক্রিয়ভাবে supabase/04_seed.sql তৈরি করার স্ক্রিপ্ট।
 * চালাতে: node scripts/build_seed_sql.js
 */
const fs = require('fs');
const path = require('path');

global.window = {};
require(path.resolve(__dirname, '../js/seed_data.js'));
const seed = global.window.BC_SEED;

function sqlStr(v) {
  if (v === null || v === undefined) return 'NULL';
  return "'" + String(v).replace(/'/g, "''") + "'";
}

function sqlJson(v) {
  return sqlStr(JSON.stringify(v === undefined ? {} : v)) + '::jsonb';
}

const lines = [
  '-- Bangla Chorcha (বাংলা চর্চা) — HSC 2027 & 2028 Seed Data',
  '-- Generated from js/seed_data.js (Chapters + Real PDF Questions)',
  ''
];

for (const c of seed.chapters) {
  lines.push(
    `insert into public.chapters (id, paper, section, title, author, exam_tier, weight, active, in_syllabus_27_28, source_ref, sort_order) values (` +
    `${sqlStr(c.id)}, ${c.paper}, ${sqlStr(c.section)}, ${sqlStr(c.title)}, ${sqlStr(c.author || '')}, ${sqlStr(c.exam_tier || 'half')}, ${c.weight || 5}, ${c.active !== false}, ${c.in_syllabus_27_28 !== false}, ${sqlStr(c.source_ref || '')}, ${c.sort_order || 0}` +
    `) on conflict (id) do update set title = excluded.title, author = excluded.author, exam_tier = excluded.exam_tier, weight = excluded.weight, sort_order = excluded.sort_order;`
  );
}

lines.push('');

for (const q of seed.questions) {
  lines.push(
    `insert into public.questions (id, chapter_id, paper, kind, style, stem, q, opts, ans, exp, board, book_ref, grp_key, subtopic, extra, status, active, in_practice, in_test) values (` +
    `${sqlStr(q.id)}::uuid, ${sqlStr(q.chapter_id)}, ${q.paper}, ${sqlStr(q.kind)}, ${sqlStr(q.style || 'সাধারণ বহুনির্বাচনি')}, ${sqlStr(q.stem || '')}, ${sqlStr(q.q)}, ${sqlJson(q.opts || [])}, ${sqlJson(q.ans)}, ${sqlStr(q.exp || '')}, ${sqlStr(q.board || '')}, ${sqlStr(q.book_ref || '')}, ${sqlStr(q.grp_key || '')}, ${sqlStr(q.subtopic || '')}, ${sqlJson(q.extra || {})}, ${sqlStr(q.status || 'approved')}, true, true, true` +
    `) on conflict (id) do nothing;`
  );
}

const outPath = path.resolve(__dirname, '../supabase/04_seed.sql');
fs.writeFileSync(outPath, lines.join('\n') + '\n', 'utf8');
console.log(`Generated ${outPath}: ${seed.chapters.length} chapters, ${seed.questions.length} questions.`);
