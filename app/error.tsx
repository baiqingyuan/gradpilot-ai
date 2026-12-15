'use client';
export default function ErrorPage({reset}:{error:Error;reset:()=>void}){return <main className="p-10"><h1 className="text-xl font-bold">这一页没有加载出来</h1><p className="muted my-4">可以重试。如果一直失败，多半是服务没有配好；刷新后，已发布的资料快照通常仍能打开。</p><button className="action" onClick={reset}>重试</button></main>}
