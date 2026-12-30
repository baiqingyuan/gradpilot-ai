export const advisorPrompts=[
 '对比我已收藏的项目',
 '梳理 2027 推免与海外申请关键节点',
 '整理联系导师套磁邮件要点',
 '按我的学校和专业，列出接下来要核对的官网事项',
 '计算机保研夏令营与预推免简历怎么突出科研和项目',
 '申请海外 CS 硕士，选校梯度与推荐信时间怎么安排',
] as const;

export function advisorPromptOf(value:string){
 const text=value.trim();
 return (advisorPrompts as readonly string[]).includes(text)?text:'';
}

export function advisorPromptRows(prompts:readonly string[]=advisorPrompts){
 const mid=Math.ceil(prompts.length/2);
 return [prompts.slice(0,mid),prompts.slice(mid)] as [string[],string[]];
}
