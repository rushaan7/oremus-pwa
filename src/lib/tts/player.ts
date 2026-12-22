import { findCueAtTime, getStepStartTime, getUniqueClipRefs, type Timeline } from "./timeline";
import { readClipBytes, type TtsClip } from "./packs";
export class TtsPlayer{
 private audio:HTMLAudioElement|null=null;private url:string|null=null;private tl:Timeline|null=null;private lastStep=-1;
 onStepChange?:(step:number)=>void;
 async prepare(tl:Timeline,clips:Record<string,TtsClip>){this.tl=tl;const bytes=new Map<string,ArrayBuffer>();for(const id of getUniqueClipRefs(tl)){const b=await readClipBytes(clips[id]!);if(!b)throw new Error(`missing clip ${id}`);bytes.set(id,b)}const blob=new Blob(tl.clips.map(id=>bytes.get(id)!),{type:"audio/mpeg"});if(this.url)URL.revokeObjectURL(this.url);this.url=URL.createObjectURL(blob);this.audio=new Audio(this.url);this.audio.addEventListener("timeupdate",this.sync);document.addEventListener("visibilitychange",this.sync)}
 private sync=()=>{if(!this.audio||!this.tl)return;const cue=findCueAtTime(this.tl,this.audio.currentTime);if(cue&&cue.stepIndex!==this.lastStep){this.lastStep=cue.stepIndex;this.onStepChange?.(cue.stepIndex)}};
 async play(){await this.audio?.play();if("mediaSession" in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:"Oremus"});navigator.mediaSession.setActionHandler("play",()=>void this.play());navigator.mediaSession.setActionHandler("pause",()=>this.pause());navigator.mediaSession.setActionHandler("previoustrack",()=>this.seekToStep(this.lastStep-1));navigator.mediaSession.setActionHandler("nexttrack",()=>this.seekToStep(this.lastStep+1))}}
 pause(){this.audio?.pause()}
 setPlaybackRate(r:number){if(this.audio)this.audio.playbackRate=Math.max(0.85,Math.min(1.25,r))}
 seekToStep(step:number){if(!this.audio||!this.tl)return;const t=getStepStartTime(this.tl,step);if(t!==undefined)this.audio.currentTime=t}
 stop(){this.audio?.pause();this.audio?.removeEventListener("timeupdate",this.sync);document.removeEventListener("visibilitychange",this.sync);if(this.audio)this.audio.src="";if(this.url)URL.revokeObjectURL(this.url);this.url=null}
}
