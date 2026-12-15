export function programStatusNote(status:string){
 if(status==='snapshot')return '没有配置数据库。项目使用随网站发布的资料快照，截止日期、费用和名单请对照官网。';
 if(status==='partial')return '数据库暂时连不上，已改用随网站发布的项目快照。这是环境配置问题，不影响查阅这些快照。请对照官网核对。';
 if(status==='connected')return '截止日期和费用可能有变化，请对照官网核对。';
 if(status==='error')return '项目资料没有加载出来。请重试。如果数据库没配好，刷新后通常仍能看到随网站发布的快照。';
 if(status==='demo')return '当前是演示数据，项目为虚构示例，不代表真实招生信息。';
 return '';
}

export function facultyStatusNote(status:string,database:string,count:number){
 if(status==='loading')return '正在读取官网资料…';
 if(status==='unavailable')return '师资资料暂时读不出来。下面只显示人工整理的记录。';
 if(database==='unconfigured')return `没有配置数据库，正在使用随网站发布的师资快照，共 ${count} 条。快照可能过期，请对照官网。`;
 if(database==='unreachable')return `数据库暂时连不上，已改用随网站发布的师资快照，共 ${count} 条。这是环境配置问题。`;
 if(status==='partial')return `当前显示已发布的官网快照和人工整理的记录，共 ${count} 条。`;
 return `共 ${count} 条研究者资料，可能包含跨单位重复。自动资料只覆盖部分院系，范围见下方目录。`;
}
