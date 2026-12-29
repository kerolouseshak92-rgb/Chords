import * as tf from '@tensorflow/tfjs';
import {BasicPitch,outputToNotesPoly,noteFramesToTime} from '@spotify/basic-pitch';
const bin=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
let model;
window.bpNotes=async(audio,json,weights)=>{
  if(!model){
    const h={load:async()=>({modelTopology:json.modelTopology,weightSpecs:json.weightsManifest.flatMap(g=>g.weights),weightData:bin(weights),format:json.format,generatedBy:json.generatedBy,convertedBy:json.convertedBy,signature:json.signature,userDefinedMetadata:json.userDefinedMetadata})};
    model=tf.loadGraphModel(h);
  }
  const F=[],O=[];
  await new BasicPitch(model).evaluateModel(audio,(f,o)=>{F.push(...f);O.push(...o)},()=>{});
  return noteFramesToTime(outputToNotesPoly(F,O,.5,.3,8,true,1100,70));
};
