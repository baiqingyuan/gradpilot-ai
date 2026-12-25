/** A keyword-based focus view; source snapshots remain intact for review. This is not an official subject classification. */
type FocusDirection={name:string;[key:string]:unknown};
type FocusProgram={name?:unknown;direction?:unknown;directions?:unknown;[key:string]:unknown};
const topics=/计算机|计算数学|软件|操作系统|数据结构|算法|数据库|分布式|云计算|互联网计算|边缘计算|高性能计算|人机交互|图像处理|知识图谱|神经网络|多模态|基础模型|人工智能|机器学习|深度学习|网络空间安全|网络安全|信息安全|信息保护|密码|智能科学|智能技术|数据科学|数据工程|大数据|计算机视觉|自然语言处理|大模型|语言模型|机器人|模式识别|生物信息|计算语言|网络工程|网络技术|网络系统|数据挖掘|信息检索|虚拟现实|图形学|智能制造|工程硕博士|comput|software|operating system|database|algorithm|distributed system|cloud computing|multimodal|neural network|machine learning|artificial intelligence|cyber.?security|information security|data science|data engineering|robotic|language model|computer vision|master of information technology/i;
const relevant=(text:unknown):boolean=>typeof text==='string'&&topics.test(text);
const informationProgram=/^(?:信息(?:技术|系统)硕士|master of information systems)(?=$|[（(\s])/i;
export function focusProgram<T extends FocusProgram>(p:T):T|null{
 if(!p||typeof p!=='object'||typeof p.name!=='string')return null;
 const parts=p.name.split(' · ');const hasDept=parts.length>1&&/(学院|学部|研究院|研究所|系)$/.test(parts[0]);
 const department=hasDept?parts[0]:'';const title=hasDept?parts.slice(1).join(' · '):p.name;
 // A management degree mentioning a technology sector is not a technical programme.
 if(/工商管理|\bMBA\b|business administration/i.test(title))return null;
 const directions=Array.isArray(p.directions)?p.directions.filter((v:unknown):v is FocusDirection=>!!v&&typeof v==='object'&&typeof (v as FocusDirection).name==='string'):[];
 const direct=informationProgram.test(title)||relevant(title)||relevant(p.direction);
 const matching=directions.filter(d=>relevant(d.name));
 const computingDept=/计算机|网络安全|网络空间|人工智能|软件|计算学部/.test(department);
 const broadInComputingDept=computingDept&&/电子信息|信息与通信工程/.test(title);
 if(!direct&&!matching.length&&!broadInComputingDept)return null;
 // For a wider field, show only clearly relevant directions, and disclose the scope.
 if(!direct&&matching.length&&matching.length<directions.length)return {...p,directions:matching,scope_filtered:true};
 return p;
}
