import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';

test('mentor search hides faculty source folds and snapshot implementation notes',()=>{
 const mentors=readFileSync('components/mentor-explorer.tsx','utf8');
 assert.doesNotMatch(mentors,/已加载师资来源与时效/);
 assert.doesNotMatch(mentors,/各校官方师资目录/);
 assert.doesNotMatch(mentors,/FacultyCoveragePanel/);
 assert.doesNotMatch(mentors,/facultyStatusNote/);
 assert.doesNotMatch(mentors,/没有配置数据库/);
 assert.match(mentors,/搜索导师/);
 assert.match(mentors,/mentor-grid/);
 assert.match(mentors,/当前 \{rows.length\} 条/);
});

test('settings is a centered two-pane modal and hosts faculty sources',()=>{
 const settings=readFileSync('components/settings-panel.tsx','utf8');
 const browser=readFileSync('components/faculty-source-browser.tsx','utf8');
 const css=readFileSync('app/globals.css','utf8');
 assert.match(settings,/外观主题/);
 assert.match(settings,/升学背景/);
 assert.match(settings,/师资来源与目录/);
 assert.match(settings,/数据与关于/);
 assert.match(settings,/API 接入/);
 assert.match(settings,/管理后台/);
 assert.match(settings,/FacultySourceBrowser/);
 assert.match(settings,/storedTheme/);
 assert.match(settings,/settings-nav/);
 assert.match(browser,/已加载师资来源与时效/);
 assert.match(browser,/各校官方师资目录/);
 assert.match(browser,/loadSupervisorCoverage/);
 assert.match(browser,/target="_blank"/);
 assert.match(css,/\.settings-layer \{[\s\S]*justify-content: center;/);
 assert.match(css,/\.settings-layer \{[\s\S]*align-items: center;/);
 assert.match(css,/\.settings-panel \{[\s\S]*width: min\(920px, 94vw\);/);
 assert.match(css,/\.settings-panel \{[\s\S]*height: min\(780px, 90vh\);/);
 assert.match(css,/\.settings-panel \{[\s\S]*border-radius: 22px;/);
 assert.match(css,/\.settings-body \{[\s\S]*grid-template-columns: 200px minmax\(0, 1fr\);/);
 assert.match(css,/\.settings-panel \.settings-search input \{/);
 assert.match(css,/\.settings-faculty \{[\s\S]*grid-template-rows: auto minmax\(0, 1fr\) minmax\(0, 1fr\);/);
 assert.match(css,/@media \(max-width: 800px\) \{[\s\S]*\.settings-nav \{[\s\S]*flex-direction: row;/);
 assert.doesNotMatch(css,/\.settings-layer \{[\s\S]*justify-content: flex-end;/);
});

test('overview quick lookup cards keep readable padding and default light paper',()=>{
 const css=readFileSync('app/globals.css','utf8');
 const home=readFileSync('components/home-app.tsx','utf8');
 const theme=readFileSync('lib/theme.ts','utf8');
 const layout=readFileSync('app/layout.tsx','utf8');
 assert.match(home,/home-entry/);
 assert.match(home,/搜院校/);
 assert.match(css,/\.home-entry \{[\s\S]*padding: 18px 20px;/);
 assert.match(css,/\.home-entry \{[\s\S]*gap: 8px;/);
 assert.match(css,/\.home-entry strong \{[\s\S]*font-size: 18px;/);
 assert.match(css,/\.home-entry span \{[\s\S]*line-height: 1\.6;/);
 assert.match(css,/\.bubble-panel \{[\s\S]*padding: 20px 22px 22px;/);
 assert.match(css,/\.upcoming-block \.program-card \{ padding: 18px 20px; \}/);
 assert.match(css,/--bg: #f6f3ec;/);
 assert.match(css,/--card: #fbf9f4;/);
 assert.match(css,/html \{ scroll-behavior: smooth; background: var\(--bg\); color-scheme: light; \}/);
 assert.doesNotMatch(css,/@media \(prefers-color-scheme: dark\)/);
 assert.match(theme,/t==='dark'\?'dark':'light'/);
 assert.match(layout,/data-theme="light"/);
});
