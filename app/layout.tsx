import './globals.css';
import type {Metadata} from 'next';

export const metadata:Metadata={
 metadataBase:new URL('https://gradpilot-ai-five.vercel.app'),
 title:'GradPilot · 计算机方向研究生资料',
 description:'整理计算机、人工智能、网络安全和大模型方向的院校目录、研究生项目、师资名录，以及已经打开核对过的官网入口。不估计录取概率，也不是学校或教育主管部门的官方发布。',
};

export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="zh-CN"><body>{children}</body></html>;
}
