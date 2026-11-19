import {coverageKind,coverageLabels,type InstitutionCoverage} from '@/lib/institution-coverage';
import {facultyFreshnessWarning} from '@/lib/faculty-freshness';

const dateFormat=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
const campusDate=(date:string)=>dateFormat.format(new Date(date));

export function CoverageCardSummary({row,programmesReady,facultyReady}:{
  row:InstitutionCoverage|undefined;
  programmesReady:boolean;
  facultyReady:boolean;
}){
  const complete=programmesReady&&facultyReady;
  const programmes=row?.programmes.length??0;
  const faculty=row?.facultyRecords??0;
  const manual=row?.manualResearchers??0;
  return <div className="mt-4 space-y-1 border-t border-white/10 pt-3">
    <span className="text-xs font-semibold text-lime-200">
      {complete?coverageLabels[coverageKind(row)]:'覆盖状态待确认'}
    </span>
    <p>{programmesReady?`项目 ${programmes} 个`:'项目状态待确认'} · {facultyReady?`师资名录 ${faculty} 条`:'师资名录状态待确认'}</p>
    {!!manual&&<p>另有人工整理的师资资料</p>}
  </div>;
}

export function CoverageDetailSummary({row,programmesReady,facultyReady,facultyLoading}:{
  row:InstitutionCoverage|undefined;
  programmesReady:boolean;
  facultyReady:boolean;
  facultyLoading:boolean;
}){
  const otherProgrammes=row?row.programmes.length-row.verifiedProgrammes-row.catalogueProgrammes:0;
  const olderFaculty=row?.faculty.filter(s=>facultyFreshnessWarning(s.retrievedAt,s.origin!=='reviewed')).length??0;
  return <section className="card detail-wide">
    <h2>资料覆盖与时效</h2>
    <dl className="fact-list">
      <div>
        <dt>人工核验项目</dt>
        <dd>{programmesReady?`${row?.verifiedProgrammes??0} 个`:'待确认'}</dd>
      </div>
      <div>
        <dt>官网目录提取项目</dt>
        <dd>{programmesReady?`${row?.catalogueProgrammes??0} 个`:'待确认'}</dd>
      </div>
      {!!otherProgrammes&&<div><dt>其他已发布项目</dt><dd>{otherProgrammes} 个</dd></div>}
      {!!row?.newestProgrammeCheck&&<div><dt>最近项目核验或提取</dt><dd>{campusDate(row.newestProgrammeCheck)}</dd></div>}
      <div>
        <dt>已加载师资名录</dt>
        <dd>{facultyReady?`${row?.faculty.length??0} 个目录，${row?.facultyRecords??0} 条`:facultyLoading?'读取中':'待确认'}</dd>
      </div>
      {!!row?.facultyRecords&&<div><dt>含研究方向</dt><dd>{row.facultyWithDirections} 条目录记录</dd></div>}
      {!!row?.newestFacultySnapshot&&<div><dt>最近师资核验或采集</dt><dd>{campusDate(row.newestFacultySnapshot)}</dd></div>}
      {!!row?.manualResearchers&&<div><dt>人工整理师资资料</dt><dd>{row.manualResearchers} 条库内记录</dd></div>}
    </dl>
    {!!row?.olderProgrammes&&<p className="muted text-sm">{row.olderProgrammes} 个项目的核验或提取时间已达到 45 天，请核对官网。</p>}
    {!!olderFaculty&&<p className="muted text-sm">{olderFaculty} 个师资目录需要复核。具体见来源明细。</p>}
    <p className="muted text-sm mt-3">同一教师可能出现在多个目录。项目要求、费用及教师招生情况以院系官网为准。</p>
  </section>;
}
