import { redirect } from "next/navigation";
export default async function P({params}:{params:Promise<{version:string;book:string;chapter:string}>}){const p=await params;redirect(`/bible/read?v=${p.version}&b=${p.book}&c=${p.chapter}`);}
