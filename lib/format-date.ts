const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const dateOnly=/^\d{4}-\d{2}-\d{2}$/;

/** Calendar dates stay YYYY-MM-DD. Instants are the Beijing calendar day. */
export function formatDate(value?:string|null):string{
 if(!value)return '日期待核实';
 if(dateOnly.test(value))return value;
 const at=Date.parse(value);
 if(!Number.isFinite(at))return '日期待核实';
 return day.format(new Date(at));
}

/** Date-only values stay as a date. Instants include Beijing hours and minutes. */
export function formatDateTime(value?:string|null):string{
 if(!value)return '日期待核实';
 if(dateOnly.test(value))return value;
 const at=Date.parse(value);
 if(!Number.isFinite(at))return '日期待核实';
 const date=new Date(at);
 return `${day.format(date)} ${clock.format(date)}`;
}
