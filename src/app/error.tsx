"use client";
export default function ErrorPage({reset}:{reset:()=>void}){return <div className="space-y-4 p-8"><h1 className="font-serif text-3xl">Something went wrong</h1><button onClick={reset} className="min-h-[44px] rounded-md border px-4">Reload</button></div>}
