import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import ts from 'typescript';
import vm from 'node:vm';

function run(file,requireMap={}){
 const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 vm.runInNewContext(js,{exports:module.exports,module,require:(name)=>{if(requireMap[name])return requireMap[name];throw new Error(name)},Date,Number,Intl,Map,Set},{filename:file});
 return module.exports;
}

test('theme defaults to light paper and only stores an explicit dark choice',()=>{
 const theme=run('lib/theme.ts');
 assert.equal(theme.THEME_KEY,'gp-theme');
 assert.equal(theme.themeOf(null),'light');
 assert.equal(theme.themeOf('dark'),'dark');
 assert.equal(theme.themeOf('system'),'light');
 assert.equal(theme.readStoredTheme('dark'),'dark');
 assert.match(theme.themeBootScript,/gp-theme/);
 assert.match(theme.themeBootScript,/data-theme/);
 const layout=readFileSync('app/layout.tsx','utf8');
 assert.match(layout,/themeBootScript/);
 assert.match(layout,/data-theme="light"/);
});

test('choice menus flip above the trigger and stay inside the viewport',()=>{
 const menu=run('lib/choice-menu.ts');
 const below=menu.choiceMenuBox({top:80,bottom:120,left:40,width:180},{width:1200,height:800});
 assert.equal(below.placement,'bottom');
 assert.equal(below.top,124);
 assert.ok(below.width>=240);
 const above=menu.choiceMenuBox({top:700,bottom:740,left:40,width:180},{width:1200,height:800});
 assert.equal(above.placement,'top');
 assert.ok(above.bottom>0);
 const shifted=menu.choiceMenuBox({top:80,bottom:120,left:1100,width:180},{width:1200,height:800});
 assert.ok(shifted.left+shifted.width<=1192);
 const source=readFileSync('components/choice-select.tsx','utf8');
 assert.match(source,/createPortal/);
 assert.match(source,/document\.body/);
 assert.match(source,/getBoundingClientRect/);
 const collapse=readFileSync('components/motion-ui.tsx','utf8');
 assert.match(collapse,/onAnimationComplete/);
 assert.match(collapse,/setOverflow\('visible'\)/);
});

test('school detail opens the first populated section and keeps compact badges',()=>{
 const sections=run('lib/school-sections.ts');
 assert.equal(sections.defaultSchoolSection({programmes:4,mentors:5,official:8,radar:2}),'programmes');
 assert.equal(sections.defaultSchoolSection({programmes:0,mentors:5,official:8,radar:2}),'mentors');
 assert.equal(sections.defaultSchoolSection({programmes:0,mentors:0,official:3,radar:1}),'official');
 assert.equal(sections.defaultSchoolSection({programmes:0,mentors:0,official:0,radar:0}),'overview');
 assert.equal(sections.schoolTagBadges(['985（2006名单）','211（2005名单）']).join(','),'985,211');
 assert.equal(sections.schoolDetailStats(4,5,8),'4 个项目 · 5 位导师 · 8 个官网入口');
 const explorer=readFileSync('components/school-explorer.tsx','utf8');
 assert.match(explorer,/school-tabs/);
 assert.match(explorer,/已收录项目|schoolSectionLabels/);
});

test('page chrome moves copy and settings out of the top bar and drops repeated notices',()=>{
 const home=readFileSync('components/home-app.tsx','utf8');
 assert.match(home,/SiteTools/);
 assert.match(home,/SettingsPanel/);
 assert.doesNotMatch(home,/快速查找<\/button>/);
 assert.doesNotMatch(home,/当前是随网站发布的快照，请对照官网/);
 assert.doesNotMatch(home,/className="colophon"/);
 assert.doesNotMatch(home,/ScopeNote/);
 assert.match(home,/filter-toolbar/);
 assert.match(home,/AdvisorPrompts/);
 assert.match(home,/资料来源于官网人工核验/);
 const nav=readFileSync('components/site-nav.tsx','utf8');
 assert.match(nav,/快速查找/);
 const schools=readFileSync('components/school-explorer.tsx','utf8');
 assert.doesNotMatch(schools,/先看已有资料的学校/);
 assert.doesNotMatch(schools,/ScopeNote/);
});
