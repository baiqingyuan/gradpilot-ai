import reviews from '@/data/source-reviews.json';
import {formatDateTime} from '@/lib/format-date';
export default function SourceReviewHistory({programId}:{programId:string}){
 const rows=reviews.filter(r=>r.program_id===programId).sort((a,b)=>Date.parse(b.reviewed_at)-Date.parse(a.reviewed_at));
 if(!rows.length)return null;
 return <details className="more"><summary>人工复核记录（{rows.length}）</summary><p className="muted">记录只覆盖下列字段。其他条件请对照官网。时间按北京时间。</p>{rows.map(r=><div className="detail-row" key={r.program_id+r.reviewed_at}><b className="num">{formatDateTime(r.reviewed_at)}</b><span>核对范围：{r.checked_fields.join('、')}</span><p>{r.summary}</p><div className="source-links">{r.source_urls.map((url,i)=><a className="text-link" key={url} href={url} target="_blank" rel="noopener noreferrer">核对来源 {i+1}</a>)}</div></div>)}</details>;
}
