"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
const VoicePanel=dynamic(()=>import("@/components/tts/VoicePanel"),{ssr:false});
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useSettingsStore } from "@/lib/store/settings";
export function AaButton(){
 const [open,setOpen]=useState(false); useEffect(()=>{const h=()=>setOpen(true);window.addEventListener("oremus:open-audio-panel",h);return()=>window.removeEventListener("oremus:open-audio-panel",h)},[]);
 const theme=useSettingsStore(s=>s.theme), setTheme=useSettingsStore(s=>s.setTheme);
 const languageMode=useSettingsStore(s=>s.languageMode), setLanguageMode=useSettingsStore(s=>s.setLanguageMode);
 const fontSize=useSettingsStore(s=>s.fontSize), setFontSize=useSettingsStore(s=>s.setFontSize);
 return <>
  <button type="button" aria-label="Aa reading sheet" onClick={()=>setOpen(true)} className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-sm font-medium text-muted hover:text-ink">Aa</button>
  <BottomSheet open={open} onClose={()=>setOpen(false)} title="Reading">
   <div className="space-y-5">
    <div><p className="mb-2 text-sm text-muted">Theme</p><div className="flex gap-2">{(["parchment","vellum","nocturne"] as const).map(t=><button key={t} type="button" aria-pressed={theme===t} onClick={()=>setTheme(t)} className="min-h-[44px] flex-1 rounded-md border border-hairline capitalize">{t}</button>)}</div></div>
    <div><p className="mb-2 text-sm text-muted">Language</p><div className="flex gap-2">{([["en","English"],["la","Latin"],["parallel","Parallel"]] as const).map(([v,l])=><button key={v} type="button" aria-pressed={languageMode===v} onClick={()=>setLanguageMode(v)} className="min-h-[44px] flex-1 rounded-md border border-hairline">{l}</button>)}</div></div>
    <div><p className="mb-2 text-sm text-muted">Font size {fontSize}</p><div className="flex gap-2"><button type="button" aria-label="Decrease font size" onClick={()=>setFontSize(fontSize-1)} className="min-h-[44px] flex-1 rounded-md border border-hairline">A−</button><button type="button" aria-label="Increase font size" onClick={()=>setFontSize(fontSize+1)} className="min-h-[44px] flex-1 rounded-md border border-hairline">A+</button></div></div>
   <VoicePanel/></div>
  </BottomSheet>
 </>;
}
