import type {FacultyCoverage} from '@/lib/faculty-coverage';
import {facultyFreshnessWarning} from '@/lib/faculty-freshness';
import {formatDateTime} from '@/lib/format-date';
export default function FacultyCoveragePanel({sources,school,status}:{sources:FacultyCoverage[];school:string;status:string}){
 const rows=sources.filter(s=>school==='全部'||s.school===school);
 return <details className="fold"><summary>已加载师资来源与时效（{rows.length} 个目录）</summary><p className="muted">统计当前加载的师资目录，条目可能跨目录重复。请向院系确认教师在申请批次的招生情况。采集时间按北京时间。</p>{status==='loading'?<p role="status">正在读取来源…</p>:!rows.length?<p className="muted">暂无可展示的来源状态，请查看官方师资目录。</p>:rows.map(s=>{const reviewed=s.origin==='reviewed';const when=/^\d{4}-\d{2}-\d{2}$/.test(s.retrievedAt)?s.retrievedAt:formatDateTime(s.retrievedAt);const warning=facultyFreshnessWarning(s.retrievedAt,!reviewed);return <div className="detail-row" key={s.key}><b>{s.school} · {s.department}{s.groups.length?` · ${s.groups.join('、')}`:''}</b><span>{s.entries} 条目录记录，其中 {s.withDirections} 条含研究方向</span><span>{reviewed?`人工核验于 ${when}`:`${s.origin==='bundled'?'随网站发布的快照':'数据库快照'} · 采集于 ${when}`}</span>{warning&&<span role="status">{warning}</span>}{s.rejectedUpdate&&<span role="status">部分较新更新未通过检查，当前保留其他可用资料。</span>}<a className="text-link" href={s.url} target="_blank" rel="noopener noreferrer">核对官网目录</a></div>})}</details>;
}
