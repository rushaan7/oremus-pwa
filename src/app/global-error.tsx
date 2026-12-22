"use client";
export default function GlobalError({reset}:{reset:()=>void}){return <html><body><h1>Something went wrong</h1><button onClick={reset}>Reload</button></body></html>}
