export type ProgramDirection={code:string;name:string;study_mode:string;note?:string};
export type ProgramKeyDate={label:string;date:string;note:string};
/** Only explicit calendar dates are shown; unversioned month/day text stays in notes. */
export function programKeyDates(value:unknown):ProgramKeyDate[]{
 if(!Array.isArray(value))return [];
 const rows:ProgramKeyDate[]=[];const seen=new Set<string>();
 for(const row of value.slice(0,20)){
  if(!row||typeof row!=='object'||typeof row.label!=='string'||!row.label.trim()||row.label.length>100||typeof row.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(row.date))continue;
  const at=Date.parse(row.date+'T00:00:00Z');
  if(!Number.isFinite(at)||new Date(at).toISOString().slice(0,10)!==row.date||(row.note!==undefined&&(typeof row.note!=='string'||row.note.length>500)))continue;
  const key=row.label+'|'+row.date;if(seen.has(key))continue;seen.add(key);
  rows.push({label:row.label,date:row.date,note:row.note||''});
 }
 return rows.sort((a,b)=>a.date.localeCompare(b.date));
}
export type Program={id:string;school:string;name:string;region:string;direction:string;directions?:ProgramDirection[];studyModes?:string[];keyDates?:ProgramKeyDate[];degree:string;cost:string;requirement:string;requirementUrl?:string;scopeFiltered?:boolean;isDemo?:boolean;sourceKind?:string;deadline?:string;deadlineNote?:string;deadlineUrl?:string;costUrl?:string;verifiedAt?:string;intake?:string};
export function programText(p:Program){return [p.name,p.direction,...(p.directions||[]).map(x=>[x.name,x.note||''].join(' '))].join(' ')}
/** Match a direction and mode on the same row when both filters are selected. */
export function matchesProgramFilters(p:Program,direction:string,mode:string):boolean{
 const allDirections=p.directions||[];
 const namedRows=direction==='全部'?allDirections:allDirections.filter(d=>d.name===direction);
 const matchesTop=direction!=='全部'&&p.direction===direction;
 const rows=direction==='全部'||(matchesTop&&!namedRows.length)?allDirections:namedRows;
 if(direction!=='全部'&&!matchesTop&&!namedRows.length)return false;
 if(mode==='全部')return true;
 if(!rows.length){const modes=p.studyModes||[];return mode==='未标注'?modes.length===0:modes.includes(mode)}
 return rows.some(row=>mode==='未标注'?!row.study_mode:row.study_mode===mode);
}
export function programDirections(programs:Program[]):string[]{
 return Array.from(new Set(programs.flatMap(p=>[p.direction,...(p.directions||[]).map(d=>d.name)]).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'zh-CN'));
}
/** Wait 48 hours past the date's UTC start before warning, to avoid assuming a time zone. */
export function deadlineMayHavePassed(deadline:string|null|undefined,now=Date.now()):boolean{
 if(!deadline||!/^\d{4}-\d{2}-\d{2}$/.test(deadline))return false;
 const at=Date.parse(`${deadline}T00:00:00Z`);
 return Number.isFinite(at)&&new Date(at).toISOString().slice(0,10)===deadline&&now>=at+48*60*60*1000;
}
export const deadlineFilters=['全部','可能已过','仍有截止日期','截止待核实'] as const;
export type DeadlineFilter=typeof deadlineFilters[number];
export function deadlineFilterOf(value:string|undefined):DeadlineFilter{
 return deadlineFilters.includes(value as DeadlineFilter)?value as DeadlineFilter:'全部';
}
export function matchesDeadlineFilter(program:Pick<Program,'deadline'>,filter:string,now=Date.now()):boolean{
 const due=deadlineFilterOf(filter);
 if(due==='全部')return true;
 if(due==='截止待核实')return !program.deadline;
 if(due==='可能已过')return deadlineMayHavePassed(program.deadline,now);
 return !!program.deadline&&!deadlineMayHavePassed(program.deadline,now);
}
export const programSorts=['相关','截止日期','核验','学校'] as const;
export type ProgramSort=typeof programSorts[number];
export function programSortOf(value:string|undefined):ProgramSort{
 return programSorts.includes(value as ProgramSort)?value as ProgramSort:'相关';
}
export const programSortLabels:Record<ProgramSort,string>={
 相关:'默认排序',
 截止日期:'近期截止优先',
 核验:'最新核验优先',
 学校:'按学校名称排序',
};
/** Upcoming dated deadlines first, then undated records, then dates that may already have passed. */
export function compareProgramsByDeadline(a:Pick<Program,'deadline'|'school'|'name'>,b:Pick<Program,'deadline'|'school'|'name'>,now=Date.now()):number{
 const rank=(program:Pick<Program,'deadline'>)=>{
  if(!program.deadline)return 2;
  return deadlineMayHavePassed(program.deadline,now)?3:1;
 };
 const left=rank(a),right=rank(b);
 if(left!==right)return left-right;
 if(a.deadline&&b.deadline&&a.deadline!==b.deadline)return a.deadline.localeCompare(b.deadline);
 return a.school.localeCompare(b.school,'zh-CN')||a.name.localeCompare(b.name,'zh-CN');
}
export function compareProgramsBySchool(a:Pick<Program,'school'|'name'>,b:Pick<Program,'school'|'name'>):number{
 return a.school.localeCompare(b.school,'zh-CN')||a.name.localeCompare(b.name,'zh-CN');
}
/** Newest verification first. Missing or invalid dates stay last; this does not invent a check date. */
export function compareProgramsByVerified(a:Pick<Program,'verifiedAt'|'school'|'name'>,b:Pick<Program,'verifiedAt'|'school'|'name'>):number{
 const stamp=(value:string|undefined)=>{
  if(!value)return Number.NEGATIVE_INFINITY;
  const at=Date.parse(value);
  return Number.isFinite(at)?at:Number.NEGATIVE_INFINITY;
 };
 const left=stamp(a.verifiedAt),right=stamp(b.verifiedAt);
 if(left!==right)return right-left;
 return a.school.localeCompare(b.school,'zh-CN')||a.name.localeCompare(b.name,'zh-CN');
}
const shanghaiDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
function isCalendarDate(value:string|null|undefined):value is string{
 if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const at=Date.parse(`${value}T00:00:00Z`);
 return Number.isFinite(at)&&new Date(at).toISOString().slice(0,10)===value;
}
/** Whole calendar days from the Beijing date to an explicit YYYY-MM-DD deadline. Never infers a missing date. */
export function deadlineDaysRemaining(deadline:string|null|undefined,now=Date.now()):number|null{
 if(!isCalendarDate(deadline))return null;
 const today=shanghaiDay.format(new Date(now));
 if(!isCalendarDate(today))return null;
 return Math.round((Date.parse(`${deadline}T00:00:00Z`)-Date.parse(`${today}T00:00:00Z`))/86400000);
}
/** Countdown only for dates still ahead and within 60 days. Passed dates keep the existing warning. */
export function deadlineSoonLabel(deadline:string|null|undefined,now=Date.now()):string|null{
 if(deadlineMayHavePassed(deadline,now))return null;
 const days=deadlineDaysRemaining(deadline,now);
 if(days===null||days<0||days>60)return null;
 return `距截止 ${days} 天`;
}
export function upcomingDeadlinePrograms<T extends Pick<Program,'deadline'|'school'|'name'|'isDemo'>>(programs:T[],limit=4,now=Date.now()):T[]{
 return programs
  .filter(program=>!program.isDemo&&!!program.deadline&&isCalendarDate(program.deadline)&&!deadlineMayHavePassed(program.deadline,now))
  .sort((a,b)=>compareProgramsByDeadline(a,b,now))
  .slice(0,Math.max(0,limit));
}
/** Earlier rounds can pass while the listed final deadline is still ahead. */
export function earlierRoundMayHavePassed(dates:ProgramKeyDate[]|undefined,deadline:string|null|undefined,now=Date.now()):ProgramKeyDate|null{
 if(!dates?.length||deadlineMayHavePassed(deadline,now))return null;
 const passed=dates.filter(row=>deadlineMayHavePassed(row.date,now)).sort((a,b)=>a.date.localeCompare(b.date));
 return passed.length?passed[passed.length-1]:null;
}
const schoolChineseAliases:Record<string,string>={
 'Macao Polytechnic University':'澳门理工大学 澳門理工大學 澳理大 澳理工 MPU',
 'City University of Macau':'澳门城市大学 澳門城市大學 澳城大 澳门城大',
 'Macau University of Science and Technology':'澳门科技大学 澳門科技大學 澳科大 MUST',
 'University of Macau':'澳门大学 澳門大學 澳大 Universidade de Macau',
 'Education University of Hong Kong':'香港教育大学 香港教育大學 港教大 教大 EdUHK',
 'Lingnan University':'岭南大学 嶺南大學 港岭南 Lingnan',
 'Hong Kong Baptist University':'香港浸会大学 香港浸會大學 港浸会 浸会 HKBU',
 'Hong Kong Polytechnic University':'香港理工大学 香港理工大學 港理工 理大 PolyU HKPU',
 'City University of Hong Kong':'香港城市大学 香港城市大學 港城大 城大 CityUHK CityU',
 'Chinese University of Hong Kong':'香港中文大学 港中文 中大 CUHK',
 'University of Hong Kong':'香港大学 港大 HKU',
 'Hong Kong University of Science and Technology':'香港科技大学 港科大 HKUST',
 'Nanyang Technological University':'南洋理工大学 南洋理工 NTU',
 'Imperial College London':'帝国理工学院 帝国理工 IC',
 'University of Edinburgh':'爱丁堡大学 爱丁堡 爱大',
 'University of Manchester':'曼彻斯特大学 曼大',
 'University of Bristol':'布里斯托大学',
 'King\'s College London':'伦敦国王学院 国王学院 KCL',
 'Delft University of Technology':'代尔夫特理工大学 代尔夫特理工 TU Delft',
 'New York University':'纽约大学 NYU',
 'University of California San Diego':'加州大学圣地亚哥分校 UCSD',
 'University of Pennsylvania':'宾夕法尼亚大学 宾大 UPenn',
 'Brown University':'布朗大学 Brown',
 'Purdue University West Lafayette':'普渡大学西拉法叶校区',
 'University of Illinois Urbana-Champaign':'伊利诺伊大学厄巴纳香槟分校 UIUC',
 'Cornell University':'康奈尔大学 康奈尔',
 'University of California, Los Angeles':'加利福尼亚大学洛杉矶分校 UCLA',
 'University of California, Berkeley':'加州大学伯克利分校 伯克利 UC Berkeley',
 'University of California, Irvine':'加州大学尔湾分校 尔湾 UC Irvine UCI',
 'McGill University':'麦吉尔大学 麦吉尔 McGill',
 'The University of Texas at Austin':'得克萨斯大学奥斯汀分校 UT Austin',

 'University College London':'伦敦大学学院 UCL',
 'University of Toronto':'多伦多大学 多大',
 'University of Waterloo':'滑铁卢大学 滑铁卢 Waterloo',
 'Columbia University':'哥伦比亚大学 哥大 Columbia',
 'University of Melbourne':'墨尔本大学 墨大 UniMelb',
 'The University of Melbourne':'墨尔本大学 墨大 UniMelb',
 'University of Sydney':'悉尼大学 悉尼大 USyd',
 'The University of Sydney':'悉尼大学 悉尼大 USyd',
 'University of New South Wales':'新南威尔士大学 UNSW',
 'Monash University':'莫纳什大学',
 'University of Oxford':'牛津大学',
 'University of Cambridge':'剑桥大学',
 'Carnegie Mellon University':'卡内基梅隆大学',
 'Stanford University':'斯坦福大学',
 'Singapore University of Technology and Design':'新加坡科技设计大学 新科设大 SUTD',
 'Singapore Management University':'新加坡管理大学 新加坡管大 新管大 SMU',
 'National University of Singapore':'新加坡国立大学 新国大 NUS',
 'Georgia Institute of Technology':'佐治亚理工学院 乔治亚理工 Georgia Tech GT',
 'University of Washington':'华盛顿大学 华大 UW',
 'École Polytechnique Fédérale de Lausanne':'洛桑联邦理工学院 EPFL',
 'University of British Columbia':'不列颠哥伦比亚大学 英属哥伦比亚大学 UBC',
 'Technical University of Munich':'慕尼黑工业大学 TUM',
 'ETH Zurich':'苏黎世联邦理工学院 ETH',
 'The University of Tokyo':'东京大学 东大',
 'Korea Advanced Institute of Science and Technology':'韩国科学技术院 KAIST',
 '清华大学':'清华大学 清华',
 '北京大学':'北京大学 北大',
 '复旦大学':'复旦大学 复旦',
 '武汉大学':'武汉大学 武大',
 '华中科技大学':'华中科技大学 华科',
 '北京航空航天大学':'北京航空航天大学 北航',
 '同济大学':'同济大学 同济',
 '上海交通大学':'上海交通大学 上交 上海交大',
 '南京大学':'南京大学 南大',
 '浙江大学':'浙江大学 浙大',
 '中国科学技术大学':'中国科学技术大学 中科大 中国科大',
 '哈尔滨工业大学':'哈尔滨工业大学 哈工大',
 '西安交通大学':'西安交通大学 西交大 西交',
 '中国人民大学':'中国人民大学 人大',
 '北京师范大学':'北京师范大学 北师大',
 '南开大学':'南开大学 南开',
 '天津大学':'天津大学 天大',
 '东北大学':'东北大学 东北大 NEU',
 '四川大学':'四川大学 川大',
 '电子科技大学':'电子科技大学 电子科大 成电',
 '中山大学':'中山大学 中大',
 '厦门大学':'厦门大学 厦大',
 '山东大学':'山东大学 山大',
 '吉林大学':'吉林大学 吉大',
 '东南大学':'东南大学 东大',
 '中南大学':'中南大学 中南',
 '华南理工大学':'华南理工大学 华工',
 '北京理工大学':'北京理工大学 北理工 北理',
 '大连理工大学':'大连理工大学 大工',
 '西北工业大学':'西北工业大学 西工大',
 '重庆大学':'重庆大学 重大',
 '湖南大学':'湖南大学 湖大',
 '兰州大学':'兰州大学 兰大',
 '中国农业大学':'中国农业大学 农大',
 '北京邮电大学':'北京邮电大学 北邮',
 '西安电子科技大学':'西安电子科技大学 西电',
 '华东师范大学':'华东师范大学 华东师大',
 '上海大学':'上海大学 上大',
};
const normalizedSchoolName=(name:string)=>name.toLocaleLowerCase().replace(/\s+/g,'');
const aliasNameKeys=new Set(Object.keys(schoolChineseAliases).map(normalizedSchoolName));
/** "The University of X" and "University of X" are one school when both names are vetted. */
function canonicalSchoolKey(name:string){
 const bare=normalizedSchoolName(name.replace(/^\s*the\s+/i,''));
 return bare!==normalizedSchoolName(name)&&aliasNameKeys.has(bare)?bare:normalizedSchoolName(name);
}
const schoolNameKeys=new Map<string,string>();
for(const [name,aliases] of Object.entries(schoolChineseAliases)){
 const canonical=canonicalSchoolKey(name);
 schoolNameKeys.set(normalizedSchoolName(name),canonical);
 const bare=normalizedSchoolName(name.replace(/^\s*the\s+/i,''));
 if(!schoolNameKeys.has(bare))schoolNameKeys.set(bare,canonical);
 for(const alias of aliases.match(/[\u4e00-\u9fff·]+/g)||[]){
  const aliasKey=normalizedSchoolName(alias);
  const existing=schoolNameKeys.get(aliasKey);
  if(!existing||existing===canonical)schoolNameKeys.set(aliasKey,canonical);
 }
}
function listedEnglishNames(name:string){
 const bare=name.replace(/^\s*the\s+/i,'').trim();
 if(bare&&bare!==name)return [bare];
 return schoolChineseAliases[`The ${name}`]?[`The ${name}`]:[];
}
export function schoolNameKey(name:string){
 const key=normalizedSchoolName(name);return schoolNameKeys.get(key)||key;
}
/** Exact vetted Chinese aliases may identify a school; substring matches never establish affiliation. */
export function sameSchoolName(a:string,b:string){
 const left=schoolNameKey(a),right=schoolNameKey(b);
 return !!left&&left===right;
}
export function schoolSearchTerms(name:string,aliases:string[]=[]){return [name,...listedEnglishNames(name),...aliases,schoolChineseAliases[name]||''].filter(Boolean)}
export function schoolChineseName(school:string){return schoolChineseAliases[school]||''}
/** Visible Chinese name. The full alias string stays in search via schoolChineseName. */
export function schoolDisplayName(school:string){
 return (schoolChineseAliases[school]||'').match(/[\u4e00-\u9fff·]+/)?.[0]||'';
}
const knownSchoolNeedles=(()=>{
 const rows:{needle:string;school:string}[]=[];
 const seen=new Set<string>();
 function add(needle:string,school:string){
  const key=needle.trim();
  if(!key||seen.has(key))return;
  seen.add(key);
  rows.push({needle:key,school});
 }
 for(const [name,aliases] of Object.entries(schoolChineseAliases)){
  add(name,name);
  add(name.replace(/^\s*the\s+/i,''),name);
  for(const alias of aliases.match(/[\u4e00-\u9fff·]+/g)||[])add(alias,name);
 }
 return rows.sort((a,b)=>b.needle.length-a.needle.length||a.needle.localeCompare(b.needle,'zh-CN'));
})();
/** Longest vetted school name or Chinese alias at the start of a label. Does not guess from partial words. */
export function knownSchoolFromText(text:string){
 const raw=text.trim();
 if(!raw)return '';
 if(schoolChineseAliases[raw])return raw;
 for(const row of knownSchoolNeedles){
  if(raw===row.needle||raw.startsWith(row.needle))return row.school;
 }
 return '';
}
export function programSearchText(p:Program){return [p.school,...listedEnglishNames(p.school),schoolChineseName(p.school),programText(p)].join(' ')}
/** Verification age is a warning, not a claim that the source has changed. */
export function verificationMayBeStale(verifiedAt:string|null|undefined,now=Date.now()):boolean{
 if(!verifiedAt)return false;
 const at=Date.parse(verifiedAt);
 return Number.isFinite(at)&&now>=at+45*24*60*60*1000;
}
/** Only vetted school names are mapped; unlisted schools stay explicitly unlabelled. */
const schoolCountries:Record<string,string>={
 'Macao Polytechnic University':'中国澳门',
 'City University of Macau':'中国澳门',
 'Macau University of Science and Technology':'中国澳门',
 'University of Macau':'中国澳门',
 'Education University of Hong Kong':'中国香港',
 'Lingnan University':'中国香港',
 'Hong Kong Baptist University':'中国香港',
 'Hong Kong Polytechnic University':'中国香港',
 'City University of Hong Kong':'中国香港',
 'Chinese University of Hong Kong':'中国香港',
 'University of Hong Kong':'中国香港',
 'Hong Kong University of Science and Technology':'中国香港','Nanyang Technological University':'新加坡',
 'Imperial College London':'英国','University of Edinburgh':'英国','King\'s College London':'英国',
 '天津大学':'中国内地',
 'University of Manchester':'英国','University of Bristol':'英国',
 'Purdue University West Lafayette':'美国',
 'University of Illinois Urbana-Champaign':'美国',
 'Cornell University':'美国',
 'University of California, Los Angeles':'美国',
 'University of California, Berkeley':'美国',
 'University of California, Irvine':'美国',
 'University of California San Diego':'美国',
 'McGill University':'加拿大',
 'University of Pennsylvania':'美国',
 'Brown University':'美国',
 'New York University':'美国',
 'The University of Texas at Austin':'美国',

 '南京大学':'中国内地','哈尔滨工业大学':'中国内地','上海交通大学':'中国内地','北京交通大学':'中国内地','大连理工大学':'中国内地','北京师范大学':'中国内地','中山大学':'中国内地','南开大学':'中国内地','海南大学':'中国内地','山东大学':'中国内地','北京科技大学':'中国内地','广州大学':'中国内地','华北电力大学':'中国内地','西南大学':'中国内地',
 'University College London':'英国','University of Toronto':'加拿大','University of Waterloo':'加拿大','Columbia University':'美国',
 'University of Oxford':'英国','University of Cambridge':'英国','Carnegie Mellon University':'美国','Stanford University':'美国',
 'Singapore University of Technology and Design':'新加坡',
 'Singapore Management University':'新加坡',
 'National University of Singapore':'新加坡','University of Melbourne':'澳大利亚',
 'University of Sydney':'澳大利亚','University of New South Wales':'澳大利亚','Monash University':'澳大利亚',
 'Georgia Institute of Technology':'美国','University of Washington':'美国',
 'École Polytechnique Fédérale de Lausanne':'瑞士','ETH Zurich':'瑞士',
 'University of British Columbia':'加拿大','Technical University of Munich':'德国','Delft University of Technology':'荷兰',
 'The University of Tokyo':'日本','Korea Advanced Institute of Science and Technology':'韩国',
 '中国人民大学':'中国内地','华南理工大学':'中国内地','吉林大学':'中国内地','中南大学':'中国内地',
 '东南大学':'中国内地','西北工业大学':'中国内地','中国农业大学':'中国内地','西安交通大学':'中国内地',
 '四川大学':'中国内地','电子科技大学':'中国内地','北京大学':'中国内地','清华大学':'中国内地',
 '复旦大学':'中国内地','武汉大学':'中国内地','华中科技大学':'中国内地','北京航空航天大学':'中国内地',
 '同济大学':'中国内地','浙江大学':'中国内地','上海大学':'中国内地','中国科学技术大学':'中国内地',
 '厦门大学':'中国内地','湖南大学':'中国内地','北京理工大学':'中国内地',
 '东北大学':'中国内地','重庆大学':'中国内地',
};
export function programCountry(p:Program){return schoolCountries[p.school]||'未标注'}
export function schoolRegion(school:string){return schoolCountries[school]||''}
function noteSentences(value:string){
 return value.split(/[。；]/).map(part=>part.trim()).filter(Boolean);
}
/** Omit a deadline sentence only when that whole sentence is already in the intake text. */
export function deadlineNoteBeside(intake:string|null|undefined,note:string|null|undefined){
 if(!note)return '';
 const trimmed=note.trim();
 if(!intake)return trimmed;
 const seen=new Set(noteSentences(intake));
 const chunks=trimmed.match(/[^。；]*[。；]?/g)||[];
 let removed=false;
 const kept:string[]=[];
 for(const chunk of chunks){
  const body=chunk.replace(/[。；]\s*$/,'').trim();
  if(!body)continue;
  if(seen.has(body)){removed=true;continue}
  kept.push(chunk.trim());
 }
 if(!removed)return trimmed;
 return kept.join('').replace(/[\s\u3000]+$/u,'').replace(/[\s\u3000]+(?=[。；])/g,'');
}
