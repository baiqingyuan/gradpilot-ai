/** Warnings describe snapshot age, never whether an individual is admitting students. */
export function facultyFreshnessWarning(checked:string,automatic:boolean,now=Date.now()):string|null{
 const at=Date.parse(checked);
 if(!Number.isFinite(at)||at>now+5*60*1000)return '资料更新时间异常，请核对官网。';
 if(now-at>(automatic?8:45)*24*60*60*1000)return automatic?'此资料超过 8 天未更新，请核对教师官网。':'此资料距人工核验已超过 45 天，请核对教师官网。';
 return null;
}
