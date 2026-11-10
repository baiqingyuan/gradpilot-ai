import {readFileSync} from 'node:fs'; import {test} from 'node:test'; import {strict as assert} from 'node:assert';
test('migration enables RLS for every table',()=>{const s=readFileSync('supabase/migrations/202611060001_initial.sql','utf8'); for(const name of ['profiles','admins','programs','sources','notices','favorites','tasks']) assert.match(s,new RegExp(`alter table public\\.${name} enable row level security`));});
test('public source status exposes only bounded metadata and preserves private monitor rows',()=>{
 const s=readFileSync('supabase/migrations/202611100007_public_source_status.sql','utf8');
 assert.match(s,/security definer set search_path = ''/i);assert.match(s,/grant execute on function public\.public_source_status\(\) to anon,authenticated/i);
 assert.match(s,/returns table \(source_key text, last_checked timestamptz, last_status text, last_changed timestamptz\)/i);
 assert.doesNotMatch(s,/grant\s+select\s+on\s+(?:table\s+)?public\.monitor_checks\s+to\s+(?:anon|public)/i);
 assert.doesNotMatch(s,/select\s+\*|m\.digest|m\.detail/i);
});
