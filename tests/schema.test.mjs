import {readFileSync} from 'node:fs'; import {test} from 'node:test'; import {strict as assert} from 'node:assert';
test('migration enables RLS for every table',()=>{const s=readFileSync('supabase/migrations/202611060001_initial.sql','utf8'); for(const name of ['profiles','admins','programs','sources','notices','favorites','tasks']) assert.match(s,new RegExp(`alter table public\\.${name} enable row level security`));});
test('public source status exposes only bounded metadata and preserves private monitor rows',()=>{
 const s=readFileSync('supabase/migrations/202611100007_public_source_status.sql','utf8');
 assert.match(s,/security definer set search_path = ''/i);assert.match(s,/grant execute on function public\.public_source_status\(\) to anon,authenticated/i);
 assert.match(s,/returns table \(source_key text, last_checked timestamptz, last_status text, last_changed timestamptz\)/i);
 assert.doesNotMatch(s,/grant\s+select\s+on\s+(?:table\s+)?public\.monitor_checks\s+to\s+(?:anon|public)/i);
 assert.doesNotMatch(s,/select\s+\*|m\.digest|m\.detail/i);
});
test('BNU public metadata uses fixed source keys and does not expose raw monitoring data',()=>{
 const s=readFileSync('supabase/migrations/202611100008_bnu_source_status.sql','utf8');
 assert.match(s,/security definer set search_path = ''/i);assert.match(s,/public\.public_source_status\(\)/);
 assert.match(s,/grant execute on function public\.public_source_status_v2\(\) to anon,authenticated/i);
 assert.doesNotMatch(s,/select\s+\*|m\.digest|m\.detail/i);
 const {entries}=JSON.parse(readFileSync('data/bnu-masters-2027.json','utf8'));
 for(const code of new Set(entries.map(e=>e.department_code)))assert.ok(s.includes("'"+code+"'"));
});
test('v3 exposes only fixed public status for existing and recommendation sources',()=>{
 const s=readFileSync('supabase/migrations/202611100009_recommend_source_status.sql','utf8');
 assert.match(s,/security definer set search_path = ''/i);
 assert.match(s,/grant execute on function public\.public_source_status_v3\(\) to anon,authenticated/i);
 assert.doesNotMatch(s,/select\s+\*|m\.digest|m\.detail|grant\s+select\s+on\s+(?:table\s+)?public\.monitor_checks/i);
 for(const key of ['bnu-2027-index','nju-masters-catalog','sdu-recommend-2027','ustb-recommend-2027','gzhu-recommend-2027','ncepu-recommend-2027','swu-recommend-2027'])assert.ok(s.includes(`'${key}'`));
});
test('v4 retains v3 metadata and only adds the Sydney source allowlist',()=>{
 const s=readFileSync('supabase/migrations/202611230010_sydney_source_status.sql','utf8');
 assert.match(s,/security definer set search_path = ''/i);
 assert.match(s,/from public\.public_source_status_v3\(\) as prior/);
 assert.match(s,/grant execute on function public\.public_source_status_v4\(\) to anon,authenticated/i);
 assert.doesNotMatch(s,/select\s+\*|m\.digest|m\.detail|grant\s+select\s+on\s+(?:table\s+)?public\.monitor_checks/i);
 assert.deepEqual(s.match(/'sydney-[a-z-]+'/g).sort(),['application-dates','cyber-rules','fee-guide','health-data-rules','mcs-rules','mds-rules','rtp'].map(key=>`'sydney-${key}'`));
});
