import reviews from '@/data/source-reviews.json';
export default function SourceReviewHistory({programId}:{programId:string}){
 const rows=reviews.filter(r=>r.program_id===programId).sort((a,b)=>Date.parse(b.reviewed_at)-Date.parse(a.reviewed_at));
 if(!rows.length)return null;
 return <details className="mt-3"><summary className="font-bold">人工复核记录（{rows.length}）</summary><p className="muted text-sm">记录仅覆盖下列字段；其他条件仍需核对官网。</p>{rows.map(r=><div className="detail-row" key={r.program_id+r.reviewed_at}><b>{new Date(r.reviewed_at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})}</b><span>核对范围：{r.checked_fields.join('、')}</span><p>{r.summary}</p><div className="source-links">{r.source_urls.map((url,i)=><a className="text-link" key={url} href={url} target="_blank" rel="noopener noreferrer">核对来源 {i+1} ↗</a>)}</div></div>)}</details>;
}
