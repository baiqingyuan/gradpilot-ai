import './globals.css';
import type {Metadata} from 'next';
import {pageDescription} from '@/lib/search-state';
import {themeBootScript} from '@/lib/theme';

export const metadata:Metadata={
 metadataBase:new URL('https://gradpilot-ai-five.vercel.app'),
 title:'GradPilot · 计算机方向研究生资料',
 description:pageDescription(),
};

export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="zh-CN" data-theme="light" suppressHydrationWarning>
  <head>
   <script dangerouslySetInnerHTML={{__html:themeBootScript}}/>
  </head>
  <body>{children}</body>
 </html>;
}
