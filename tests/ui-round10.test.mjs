import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';

test('bubble cards widen browse pages and keep reading pages narrower',()=>{
 const css=readFileSync('app/globals.css','utf8');
 assert.match(css,/--card: #fbf9f4;/);
 assert.match(css,/--card-hover: #ffffff;/);
 assert.match(css,/\[data-theme="dark"\] \{[\s\S]*--card: #1b1b1f;/);
 assert.match(css,/\[data-theme="dark"\] \{[\s\S]*--card-hover: #222227;/);
 assert.match(css,/\.content-wrap \{ max-width: 1120px;/);
 assert.match(css,/\.content-wrap\.reading-wrap \{ max-width: 860px; \}/);
 assert.match(css,/\.content-wrap\.compare-wrap \{ max-width: 1180px; \}/);
 assert.match(css,/\.index-list\.school-grid \{ grid-template-columns: repeat\(auto-fill, minmax\(260px, 1fr\)\); \}/);
 assert.match(css,/\.entry-list\.program-grid,[\s\S]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
 assert.match(css,/\.filter-toolbar \{[\s\S]*border-radius: 16px;/);
 assert.match(css,/\.pill-btn \{|\.line-btn, \.pill-btn \{/);
 assert.match(css,/\.choice-menu\.is-portal \{[\s\S]*z-index: 60;/);
 assert.doesNotMatch(css,/backdrop-filter/);
});

test('browse pages render card grids instead of single-column text rows',()=>{
 const schools=readFileSync('components/school-explorer.tsx','utf8');
 const mentors=readFileSync('components/mentor-explorer.tsx','utf8');
 const home=readFileSync('components/home-app.tsx','utf8');
 const timeline=readFileSync('components/program-timeline.tsx','utf8');
 const cards=readFileSync('components/program-card.tsx','utf8');
 assert.match(schools,/school-grid/);
 assert.match(schools,/program-grid/);
 assert.match(schools,/mentor-grid/);
 assert.match(schools,/official-grid/);
 assert.match(schools,/radar-grid/);
 assert.match(mentors,/mentor-grid/);
 assert.match(home,/program-grid/);
 assert.match(home,/radar-grid/);
 assert.match(home,/task-grid/);
 assert.match(home,/home-entry-grid/);
 assert.match(home,/reading-wrap/);
 assert.match(timeline,/program-grid/);
 assert.match(cards,/查看详情/);
 assert.match(cards,/加入行动清单/);
 const select=readFileSync('components/choice-select.tsx','utf8');
 assert.match(select,/createPortal/);
 assert.match(select,/document\.body/);
});
