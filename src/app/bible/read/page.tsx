import { Suspense } from "react";
import { BibleReader } from "@/components/bible/BibleViews";
export default async function BibleReadPage({searchParams}:{searchParams:Promise<{v?:string;b?:string;c?:string}>}){
 const q=await searchParams;
 return <Suspense><BibleReader version={q.v??"DRC"} bookId={(q.b??"JHN").toUpperCase()} chapter={Math.max(1,Number(q.c)||1)} /></Suspense>;
}
