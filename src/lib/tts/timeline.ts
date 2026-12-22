export interface ClipMeta{file:string;sha256:string;byteLength:number;frameCount:number;durationSec:number}
export interface StepInput{stepIndex:number;clipIds:string[];pauseRepeats?:number}
export interface Cue{startSec:number;endSec:number;stepIndex:number;clipId:string}
export interface Timeline{cues:Cue[];clips:string[];totalDurationSec:number}
export function buildTimeline(steps:StepInput[],clips:Record<string,ClipMeta>,silenceClip:string):{timeline?:Timeline;missing:string[]}{
 const missing:string[]=[];const cues:Cue[]=[];const flat:string[]=[];let t=0;
 const push=(stepIndex:number,id:string)=>{const c=clips[id];if(!c||c.frameCount<=0||c.durationSec<=0){missing.push(id);return}cues.push({startSec:t,endSec:t+c.durationSec,stepIndex,clipId:id});flat.push(id);t+=c.durationSec};
 for(const s of steps){for(const id of s.clipIds)push(s.stepIndex,id);for(let i=0;i<(s.pauseRepeats??0);i++)push(s.stepIndex,silenceClip)}
 if(missing.length)return{missing};
 return{missing,timeline:{cues,clips:flat,totalDurationSec:t}};
}
export function findCueAtTime(tl:Timeline,time:number){const t=Math.max(0,Math.min(time,tl.totalDurationSec));return tl.cues.find(c=>t>=c.startSec&&t<c.endSec)??tl.cues[tl.cues.length-1]}
export function getStepStartTime(tl:Timeline,stepIndex:number){return tl.cues.find(c=>c.stepIndex===stepIndex)?.startSec}
export function getUniqueClipRefs(tl:Timeline){return [...new Set(tl.clips)]}
