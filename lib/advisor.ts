export const advisorPrompts=[
 '对比我已收藏的项目',
 '梳理 2027 推免与海外申请关键节点',
 '整理联系导师套磁邮件要点',
 '按我的学校和专业，列出接下来要核对的官网事项',
] as const;

export function advisorPromptOf(value:string){
 const text=value.trim();
 return (advisorPrompts as readonly string[]).includes(text)?text:'';
}
