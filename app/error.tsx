'use client';
export default function ErrorPage({reset}:{error:Error;reset:()=>void}){return <main className="p-10"><h1 className="text-xl font-bold">页面加载失败</h1><p className="muted my-4">请重试，若问题持续请检查服务配置。</p><button className="action" onClick={reset}>重试</button></main>}
