const $=id=>document.getElementById(id),N=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
let ctx,buf,frames=[],hopT,chords=[],sources=[],timer,vg,ig;
const MQ=[
 {n:'عجم',sc:[0,4,8,10,14,18,22],ch:[[0,'',1.2],[5,'',1],[7,'',1],[9,'m',.8],[2,'m',.6]]},
 {n:'نهاوند',sc:[0,4,6,10,14,16,20,22],ch:[[0,'m',1.2],[5,'m',1],[7,'',.9],[10,'',.8],[8,'',.8],[3,'',.7]]},
 {n:'كرد',sc:[0,2,6,10,14,16,20],ch:[[0,'m',1.2],[1,'',.9],[10,'m',.8],[5,'m',.9],[8,'',.7]]},
 {n:'حجاز',sc:[0,2,8,10,14,16,20],ch:[[0,'',1.2],[1,'',1],[5,'m',.9],[10,'m',.8]]},
 {n:'بياتي',sc:[0,3,6,10,14,16,20],ch:[[0,'m',1.2],[5,'m',1],[10,'',.9],[3,'',.7]]},
 {n:'راست',sc:[0,4,7,10,14,18,21],ch:[[0,'5',1.2],[5,'',1],[7,'5',.9],[2,'m',.7]]},
 {n:'صبا',sc:[0,3,6,8,14,16,20],ch:[[0,'m',1.2],[3,'',1],[8,'',.8]]}];
MQ.forEach((q,m)=>N.forEach((n,i)=>$('key').add(new Option(q.n+' على '+n,m*12+i))));

function analyse(){
  const sr=buf.sampleRate,step=Math.max(1,Math.round(sr/11025)),r=sr/step;
  const a=buf.getChannelData(0),x=new Float32Array(Math.floor(a.length/step));
  for(let i=0;i<x.length;i++){let s=0;for(let j=0;j<step;j++)s+=a[i*step+j];x[i]=s/step}
  const W=512,H=256,lo=Math.floor(r/800),hi=Math.ceil(r/80);hopT=H/r;frames=[];
  const d=new Float32Array(hi+1);
  for(let s=0;s+W+hi<x.length;s+=H){
    let e=0;for(let i=0;i<W;i++)e+=x[s+i]**2;e=Math.sqrt(e/W);
    let midi=null;
    if(e>.01){
      let sum=0,best=0;
      for(let t=1;t<=hi;t++){let v=0;for(let i=0;i<W;i++)v+=(x[s+i]-x[s+i+t])**2;sum+=v;d[t]=v*t/(sum||1)}
      for(let t=Math.max(lo,2);t<hi;t++)if(d[t]<.2){while(t+1<hi&&d[t+1]<d[t])t++;best=t;break}
      if(best)midi=69+12*Math.log2(r/best/440);
    }
    frames.push({e,midi});
  }
}
let tune=0;
async function refine(){
  frames.forEach(f=>f.raw=f.midi);
  let a=0,b=0;
  frames.forEach(f=>{if(f.midi!==null){a+=Math.cos(2*Math.PI*f.midi)*f.e;b+=Math.sin(2*Math.PI*f.midi)*f.e}});
  const bins=Array(20).fill(0);
  frames.forEach(f=>{if(f.midi!==null)bins[((Math.round(f.midi*20)%20)+20)%20]+=f.e});
  const sm=bins.map((v,i)=>v+bins[(i+1)%20]*.7+bins[(i+19)%20]*.7);
  tune=sm.indexOf(Math.max(...sm))/20;if(tune>.5)tune-=1;
  try{
    const off=new OfflineAudioContext(1,Math.ceil(buf.duration*22050),22050),s=off.createBufferSource();
    s.buffer=buf;s.connect(off.destination);s.start();
    const notes=await bpNotes(await off.startRendering(),BPJ,BPW);
    if(notes.length){
      const lead=frames.map(()=>null),amp=frames.map(()=>0);
      notes.forEach(n=>{for(let i=Math.round(n.startTimeSeconds/hopT);i<(n.startTimeSeconds+n.durationSeconds)/hopT&&i<frames.length;i++)if(n.amplitude>amp[i]){amp[i]=n.amplitude;lead[i]=n.pitchMidi}});
      frames.forEach((f,i)=>{
        if(lead[i]===null){f.midi=null;return}
        const raw=f.raw===null?lead[i]:f.raw-tune;
        const micro=Math.round((raw-Math.round(raw))*2)/2;
        f.midi=lead[i]+micro;
      });
      return;
    }
  }catch(e){console.warn(e)}
  frames.forEach(f=>{if(f.midi!==null)f.midi-=tune});
}
function weigh(){
  let i=0,quiet=99;
  while(i<frames.length){
    if(frames[i].midi===null){quiet++;i++;continue}
    const m=Math.round(frames[i].midi);let j=i;
    while(j<frames.length&&frames[j].midi!==null&&Math.round(frames[j].midi)==m)j++;
    const secs=(j-i)*hopT,first=quiet*hopT>.4;
    let k=j;while(k<frames.length&&frames[k].midi===null)k++;
    const last=(k-j)*hopT>.4;
    let w=secs<.1?.3:Math.min(2.2,.7+secs*1.5);
    if(first||last)w*=1.4;
    for(;i<j;i++)frames[i].w=w;
    quiet=0;
  }
}
function histogram(from,to){
  const h=Array(24).fill(0);
  for(let i=Math.max(0,from);i<Math.min(to,frames.length);i++){
    const f=frames[i];
    if(f.midi!==null)h[((Math.round(f.midi*2)%24)+24)%24]+=f.e*(f.w||1);
  }
  return h;
}
function rank(list){
  const h=Array(24).fill(0),q=f=>((Math.round((f.raw-tune)*2)%24)+24)%24;
  const voiced=list.filter(f=>f.raw!==null&&f.raw!==undefined);
  voiced.forEach(f=>h[q(f)]+=f.e);
  const tot=h.reduce((a,b)=>a+b)||1,end=Array(12).fill(0),tail=voiced.slice(-40);
  tail.forEach(f=>{const x=q(f);if(x%2==0)end[x/2]+=1/tail.length});
  const out=[];
  MQ.forEach((m,mi)=>{for(let t=0;t<12;t++)out[mi*12+t]=m.sc.reduce((a,d)=>a+h[(d+t*2)%24],0)/tot+end[t]*.35+h[t*2]/tot*.4+h[(t*2+14)%24]/tot*.15-(mi>3?.02:0)});
  return {out,n:voiced.length};
}
function keyCandidates(){
  const {out}=rank(frames);
  return out.map((score,index)=>({score,index,label:MQ[index/12|0].n+' على '+N[index%12]}))
    .sort((a,b)=>b.score-a.score).slice(0,3);
}
let keyChoices=[];
function renderKeySuggestions(){
  const host=$('keySuggestions');
  if(!host)return;
  host.innerHTML='';
  keyChoices.forEach(c=>{
    const b=document.createElement('button');
    b.type='button';
    b.className='key-choice'+(+$('key').value===c.index?' active':'');
    b.textContent=c.label;
    b.onclick=()=>{$('key').value=c.index;renderKeySuggestions();harmonise()};
    host.append(b);
  });
}
function findKey(){const {out}=rank(frames);return out.indexOf(Math.max(...out))}
function localKeys(all){
  const main=+$('key').value,root=main%12,keys=[];
  let cur=main,a=0;
  for(let b=0;b<all.length;b++){
    if(!(b==all.length-1||(free()?all[b].end:b%4==3)))continue;
    const {out,n}=rank(frames.slice(Math.round(all[a].s/hopT),Math.round(all[b].e/hopT)));
    if(n*hopT>=2){
      let best=cur;
      out.forEach((v,k)=>{if([0,5,7].includes((k%12-root+12)%12)&&v>out[best])best=k});
      if(out[best]-out[cur]>.15)cur=best;
    }
    for(;a<=b;a++)keys[a]=cur;
  }
  return keys;
}
function yin(x,r){
  const W=512,hi=Math.ceil(r/80),d=new Float32Array(hi+1);let e=0,sum=0;
  for(let i=0;i<W;i++)e+=x[i]**2;e=Math.sqrt(e/W);if(e<.015)return null;
  for(let t=1;t<=hi;t++){let v=0;for(let i=0;i<W;i++)v+=(x[i]-x[i+t])**2;sum+=v;d[t]=v*t/(sum||1)}
  for(let t=Math.max(2,Math.floor(r/800));t<hi;t++)if(d[t]<.2){while(t+1<hi&&d[t+1]<d[t])t++;return 69+12*Math.log2(r/t/440)}
  return null;
}
let live=null,video=null;
[...$('key').options].forEach(o=>$('lkey').add(new Option(o.text,o.value)));
async function startLive(){
  stop();newCtx();await ctx.resume();
  let stream;
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}
  catch(e){$('lmsg').textContent='الكاميرا أو المايك مش متاحين. افتح الصفحة من المتصفح ووافق على الإذن.';return}
  try{
    tune=0;for(const k in cache)delete cache[k];$('lmsg').textContent='بجهز…';await loadSamples();
    const L={stream,parts:[],nodes:[]},kind=$('linst').value,k=+$('lkey').value;
    const rec=ctx.createMediaStreamDestination(),mic=ctx.createMediaStreamSource(stream),an=ctx.createAnalyser(),band=ctx.createGain();
    an.fftSize=4096;mic.connect(an);mic.connect(rec);
    band.gain.value=.3;band.connect(ctx.destination);band.connect(rec);
    const wet=ctx.createGain(),rv=ctx.createConvolver();wet.gain.value=.1;rv.buffer=room();band.connect(rv).connect(wet);wet.connect(ctx.destination);wet.connect(rec);
    L.nodes=[mic,band,wet];
    const type=['video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
    L.rec=new MediaRecorder(new MediaStream([...stream.getVideoTracks(),...rec.stream.getAudioTracks()]),type?{mimeType:type}:{});
    L.rec.ondataavailable=e=>L.parts.push(e.data);
    L.rec.onstop=()=>{
      const mp4=L.rec.mimeType.includes('mp4');video={name:'ghanwa-live.'+(mp4?'mp4':'webm'),blob:new Blob(L.parts,{type:L.rec.mimeType})};
      $('cam').hidden=true;
      const prev=$('camPreview');prev.src=URL.revokeObjectURL&&prev.src?(URL.revokeObjectURL(prev.src),''):'';
      prev.src=URL.createObjectURL(video.blob);prev.hidden=false;
      $('lsave').hidden=false;$('lredo').hidden=false;
      $('lmsg').textContent='شوف المعاينة، وبعدين احفظ أو سجّل تاني.';
    };
    const base=options(k).filter(c=>c.w),h=Array(24).fill(0),step=Math.max(1,Math.round(ctx.sampleRate/11025)),raw=new Float32Array(an.fftSize),x=new Float32Array(an.fftSize/step|0);
    let chord=null,bus=null,changed=0,cand=null,count=0,note0=null,heard=[],silent=0,struck=0,replied=true,turn=0;
    const hit=(m,at,vel,dest)=>{const src0=ctx.createBufferSource(),g=ctx.createGain();src0.buffer=note(m,kind);g.gain.value=vel;src0.connect(g).connect(dest);src0.start(at)};
    const voicing=c=>c.notes.map(n=>52+((n/2-52)%12+12)%12).sort((a,b)=>a-b);
    const change=c=>{
      const t=ctx.currentTime;
      if(bus){bus.gain.setTargetAtTime(0,t,.15);const old=bus;setTimeout(()=>old.disconnect(),1500)}
      bus=ctx.createGain();bus.connect(band);chord=c;changed=t;struck=t;
      hit(36+c.r+(c.r<4?12:0),t,.6,bus);voicing(c).forEach((m,j)=>hit(m,t+.03+j*.07,.4,bus));
      $('lchord').textContent=c.name;
    };
    L.timer=setInterval(()=>{
      an.getFloatTimeDomainData(raw);
      for(let i=0;i<x.length;i++){let v=0;for(let j=0;j<step;j++)v+=raw[raw.length-x.length*step+i*step+j];x[i]=v/step}
      const p=yin(x,ctx.sampleRate/step),now=ctx.currentTime;
      h.forEach((v,i)=>h[i]=v*.95);
      if(p===null){
        silent+=.06;cand=null;
        if(silent>1&&!replied&&chord){replied=true;heard.slice(-2).forEach((m,j)=>hit(64+((m-64)%12+12)%12,now+j*.3,.22,bus))}
        return;
      }
      silent=0;const m=Math.round(p*2)/2;h[((Math.round(p*2)%24)+24)%24]+=1;
      if(m===cand)count++;else{cand=m;count=1}
      if(count!==2||m===note0)return;
      note0=m;heard.push(m);if(heard.length>8)heard.shift();replied=false;
      const tot=h.reduce((a,b)=>a+b);
      const fit=c=>c.notes.reduce((a,n)=>a+h[n]-(c.notes.includes((n+2)%24)?0:h[(n+2)%24]*.7),0)/tot+c.w*.12+(chord&&(c.r-chord.r+12)%12==5?.07:0);
      const best=base.reduce((a,c)=>fit(c)>fit(a)?c:a);
      if(!chord||best!==chord&&now-changed>1.6&&fit(best)>fit(chord)+.12)change(best);
      else if(now-struck>.6){const v=voicing(chord),n=[v[1],v[2]||v[0]+12,v[0]+12][turn++%3];if(![1,11].includes((((n-m)%12)+12)%12)){hit(n,now,.22,bus);struck=now}}
    },60);
    live=L;L.rec.start();$('cam').srcObject=stream;$('cam').hidden=false;$('cam').play();
    $('lsave').hidden=true;$('lgo').textContent='وقّف';$('lmsg').textContent='بيسجل… غني.';
  }catch(e){console.warn(e);stream.getTracks().forEach(t=>t.stop());$('lmsg').textContent='اللايف مش شغال على المتصفح ده.'}
}
function stopLive(){
  const L=live;live=null;clearInterval(L.timer);
  L.rec.addEventListener('stop',()=>{L.stream.getTracks().forEach(t=>t.stop());L.nodes.forEach(n=>n.disconnect())});
  L.rec.stop();$('cam').hidden=true;$('lchord').textContent='';$('lgo').textContent='ابدأ لايف';
}
let starting=false;
async function goLive(){
  if(live){stopLive();return}
  if(starting)return;starting=true;
  $('lsave').hidden=true;$('lredo').hidden=true;$('camPreview').hidden=true;video=null;
  try{await startLive()}finally{starting=false}
}
$('lgo').onclick=goLive;
$('lredo').onclick=goLive;
$('lsave').onclick=async()=>{
  if(!downloads){$('lmsg').textContent='الحفظ مش متاح هنا. افتح الصفحة من المتصفح.';return}
  try{await downloads.save({filename:video.name,data:video.blob});$('lmsg').textContent='الفيديو اتحفظ.'}
  catch(e){$('lmsg').textContent=e&&e.code=='declined'?'الحفظ اتلغى.':'ماقدرتش أحفظ الفيديو.'}
};
function findTempo(){
  const on=frames.map((f,i)=>i?Math.max(0,f.e-frames[i-1].e):0);let best=0,bpm=90;
  for(let b=60;b<=150;b++){const lag=60/b/hopT,l=Math.floor(lag),q=lag-l;let s=0;for(let i=l+1;i<on.length;i++)s+=on[i]*(on[i-l]*(1-q)+on[i-l-1]*q);s*=Math.exp(-(((b-95)/50)**2));if(s>best){best=s;bpm=b}}
  return bpm;
}
function options(k=+$('key').value){
  const root=k%12,mi=k/12|0,list=MQ[mi].ch;
  const scale=MQ[mi].sc;
  const make=(r,q,w)=>{
    const rootStep=((r-root)*2+24)%24;
    let idx=scale.findIndex(x=>x===rootStep);
    if(idx<0)idx=scale.reduce((best,x,i)=>Math.abs(((x-rootStep+36)%24)-12)<Math.abs(((scale[best]-rootStep+36)%24)-12)?i:best,0);
    const degree=d=>{const pos=idx+d,oct=Math.floor(pos/scale.length);return (scale[pos%scale.length]+oct*24)%24};
    const notes=[rootStep],third=degree(2);
    if(q!=='5'||third%2)notes.push(q==='sus4'?degree(3):third);
    notes.push(degree(4));
    if(['maj7','m7','7'].includes(q))notes.push(degree(6));
    // Chord tones must be absolute 24-step pitch classes, matching histogram() and detected vocal notes.
    const absoluteNotes=notes.map(n=>(n+root*2)%24);
    return {r,q,w,name:N[r]+q+(absoluteNotes.some(n=>n%2)?' ربع تون':''),notes:absoluteNotes};
  };
  const out=list.map(([d,q,w])=>make((root+d)%12,q,w));
  if(mi<2)list.forEach(([d,q])=>{const r=(root+d)%12;out.push(make(r,q=='m'?'m7':(d==7||d==10?'7':'maj7'),0));if(d==7)out.push(make(r,'sus4',0))});
  return out;
}
const barLen=()=>60/(+$('bpm').value||90)*+$('beats').value;
const free=()=>$('style').value=='flow'&&!$('drums').value;
let segs=[];
const TR={"maj":{"0>7":1.01,"0>5":1.22,"0>2m":0.04,"0>9m":-0.01,"0>2":-0.82,"0>9":-0.8,"0>4":-1.11,"0>4m":-1.19,"0>10":-0.9,"0>11":-1.62,"0>6":-1.4,"7>0":2.11,"7>5":-0.24,"7>2m":-0.49,"7>9m":-0.58,"7>2":-1.0,"7>9":-1.93,"7>4":-1.82,"7>4m":-1.23,"7>10":-2.53,"7>11":-2.75,"7>6":-2.53,"5>0":1.61,"5>7":0.92,"5>2m":-0.48,"5>9m":-1.16,"5>2":-1.16,"5>9":-1.9,"5>4":-0.9,"5>4m":-0.95,"5>10":-0.51,"5>11":-1.88,"5>6":-2.04,"2m>0":0.21,"2m>7":1.98,"2m>5":-0.76,"2m>9m":-0.88,"2m>2":-1.53,"2m>9":-1.35,"2m>4":-1.09,"2m>4m":-0.76,"2m>10":-1.46,"2m>11":-2.24,"2m>6":-2.95,"9m>0":0.15,"9m>7":0.24,"9m>5":0.55,"9m>2m":0.98,"9m>2":0.74,"9m>9":-1.41,"9m>4":-0.3,"9m>4m":-0.44,"9m>10":-1.9,"9m>11":-1.45,"9m>6":-1.56,"2>0":0.04,"2>7":1.84,"2>5":-0.69,"2>2m":0.28,"2>9m":-0.69,"2>9":-0.94,"2>4":-1.31,"2>4m":-1.7,"2>10":-2.39,"2>11":-2.3,"2>6":-2.61,"9>0":-0.72,"9>7":-0.45,"9>5":-1.01,"9>2m":1.57,"9>9m":-1.19,"9>2":1.25,"9>4":-1.0,"9>4m":-1.78,"9>10":-1.88,"9>11":-1.79,"9>6":-2.13,"4>0":-0.72,"4>7":-0.93,"4>5":0.05,"4>2m":-0.71,"4>9m":1.58,"4>2":-1.0,"4>9":0.97,"4>4m":-1.75,"4>10":-2.3,"4>11":-1.09,"4>6":-1.88,"4m>0":-0.16,"4m>7":-0.33,"4m>5":0.46,"4m>2m":0.34,"4m>9m":0.72,"4m>2":-1.22,"4m>9":1.03,"4m>4":-1.33,"4m>10":-2.13,"4m>11":-1.19,"4m>6":-2.03,"10>0":1.34,"10>7":-0.5,"10>5":0.63,"10>2m":-1.22,"10>9m":-0.76,"10>2":-2.1,"10>9":0.16,"10>4":-1.72,"10>4m":-0.97,"10>11":-1.76,"10>6":-3.01,"11>0":0.66,"11>7":-0.7,"11>5":-0.56,"11>2m":-1.33,"11>9m":-1.3,"11>2":-1.62,"11>9":-0.74,"11>4":1.33,"11>4m":0.68,"11>10":-0.29,"11>6":-1.05,"6>0":1.4,"6>7":0.25,"6>5":0.22,"6>2m":-0.91,"6>9m":-2.0,"6>2":-1.55,"6>9":-1.79,"6>4":-0.91,"6>4m":-1.56,"6>10":-2.65,"6>11":0.5},"min":{"0m>10":0.62,"0m>7":0.4,"0m>8":0.45,"0m>3":-0.26,"0m>5m":0.57,"0m>5":0.43,"0m>7m":-0.14,"0m>2":-0.78,"0m>0":-1.3,"0m>2m":-1.02,"0m>9":-1.49,"10>0m":1.6,"10>7":-0.96,"10>8":0.36,"10>3":1.06,"10>5m":-0.87,"10>5":-0.58,"10>7m":-1.01,"10>2":-3.64,"10>0":-1.36,"10>2m":-3.0,"10>9":-1.85,"7>0m":2.15,"7>10":-1.82,"7>8":-0.69,"7>3":-1.78,"7>5m":-1.16,"7>5":-1.8,"7>7m":-2.32,"7>2":-1.76,"7>0":0.05,"7>2m":-1.96,"7>9":-2.81,"8>0m":0.78,"8>10":1.0,"8>7":0.84,"8>3":0.34,"8>5m":-0.38,"8>5":-1.41,"8>7m":-0.55,"8>2":-0.71,"8>0":-2.58,"8>2m":-1.48,"8>9":-2.63,"3>0m":0.37,"3>10":1.0,"3>7":-0.27,"3>8":0.99,"3>5m":-0.13,"3>5":0.03,"3>7m":-1.22,"3>2":-0.58,"3>0":-1.35,"3>2m":-0.99,"3>9":-1.92,"5m>0m":1.31,"5m>10":0.92,"5m>7":0.71,"5m>8":-0.29,"5m>3":-0.31,"5m>5":-2.02,"5m>7m":-0.6,"5m>2":-0.82,"5m>0":-1.37,"5m>2m":-1.9,"5m>9":-2.7,"5>0m":1.3,"5>10":0.94,"5>7":-0.47,"5>8":0.05,"5>3":-0.07,"5>5m":-0.5,"5>7m":-0.87,"5>2":-1.1,"5>0":-1.4,"5>2m":-1.62,"5>9":-2.2,"7m>0m":1.68,"7m>10":-0.52,"7m>7":-1.19,"7m>8":0.13,"7m>3":-0.62,"7m>5m":0.08,"7m>5":-0.39,"7m>2":-1.31,"7m>0":-0.36,"7m>2m":-0.94,"7m>9":-1.41,"2>0m":-0.7,"2>10":-1.66,"2>7":2.01,"2>8":-1.05,"2>3":-1.49,"2>5m":-1.63,"2>5":-2.3,"2>7m":0.05,"2>0":-1.55,"2>2m":-1.45,"2>9":-2.24,"0>0m":0.55,"0>10":-0.53,"0>7":0.1,"0>8":-0.53,"0>3":-1.46,"0>5m":1.17,"0>5":0.57,"0>7m":-1.22,"0>2":-1.32,"0>2m":-1.06,"0>9":-1.22,"2m>0m":0.86,"2m>10":-1.24,"2m>7":1.47,"2m>8":-1.6,"2m>3":-0.18,"2m>5m":-1.75,"2m>5":-2.11,"2m>7m":-0.13,"2m>2":-1.85,"2m>0":-1.85,"2m>9":-1.54,"9>0m":-0.73,"9>10":-1.13,"9>7":-0.32,"9>8":0.41,"9>3":-1.01,"9>5m":-1.79,"9>5":-1.95,"9>7m":-1.47,"9>2":1.25,"9>0":-3.0,"9>2m":0.75}};
function segments(){
  const out=[],D=buf.duration;
  if(!free()){
    const len=barLen(),off=+$('off').value||0,n=Math.max(1,Math.ceil((D-off)/len-.1));
    for(let b=0;b<n;b++)out.push({s:off+b*len,e:off+(b+1)*len});
    return out;
  }
  const cuts=[];let last=-9,quiet=99,prev=null;
  frames.forEach((f,i)=>{
    const t=i*hopT;
    if(f.midi===null){quiet+=hopT;return}
    const phrase=quiet>.45,onset=prev===null||quiet>.08||Math.abs(f.midi-prev)>.8;
    if(phrase&&t-last>.8||onset&&t-last>=2.2||t-last>=5){cuts.push({t,phrase});last=t}
    quiet=0;prev=f.midi;
  });
  cuts.forEach((c,i)=>out.push({s:c.t,e:i+1<cuts.length?cuts[i+1].t:D,first:c.phrase,end:i+1==cuts.length||cuts[i+1].phrase}));
  return out;
}
const hist=g=>histogram(Math.round(g.s/hopT),Math.round(g.e/hopT));
let cur=0;
function preview(b){
  stop();ctx.resume();
  const g=segs[b],c=chords[b],t=ctx.currentTime+.1,len=Math.min(g.e,buf.duration)-g.s,kind=$('inst').value;
  const bus=ctx.createGain();bus.connect(ctx.destination);
  const add=(data,when,vol,from,dur)=>{const n=ctx.createBufferSource(),v=ctx.createGain();n.buffer=data;v.gain.value=vol;n.connect(v).connect(bus);n.start(when,from,dur);sources.push(n)};
  if(len>0)add(buf,t,+$('vv').value,g.s,len);
  [36+c.r+(c.r<4?12:0),...c.notes.map(n=>52+((n/2-52)%12+12)%12)].forEach((m,j)=>add(note(m,kind),t+j*.05,$('iv').value*.3,0,Math.max(1,len)));
}
$('other').onclick=()=>{
  const b=Math.min(cur,chords.length-1),g=segs[b],o=options(),h=hist(g),tot=h.reduce((a,x)=>a+x)||1;
  const rank=o.filter(c=>c.w).map(c=>[c,c.notes.reduce((a,n)=>a+h[n],0)/tot+c.w*.12]).sort((x,y)=>y[1]-x[1]).map(x=>x[0]);
  const i=rank.findIndex(c=>c.r==chords[b].r&&c.q[0]==chords[b].q[0]);
  const next=rank[(i+1)%rank.length];chords[b]=o.find(c=>c.r==next.r&&c.q==next.q);
  $('bars').children[b].value=o.indexOf(chords[b]);
  $('which').textContent='غيّرت الكورد رقم '+(b+1)+'. اسمع، ولو لسه مش راكب دوس تاني.';
  preview(b);
};
function harmonise(){
  stop();cur=0;
  const o=[],find=(r,q,base)=>o.find(c=>c.r==r&&c.q==q&&(!base||(q==='sus4'?c.notes[0]===base.notes[0]&&c.notes[2]===(base.q==='5'?base.notes[1]:base.notes[2]):base.q==='5'?c.notes[0]===base.notes[0]&&c.notes[2]===base.notes[1]:c.notes.slice(0,3).join(',')===base.notes.slice(0,3).join(','))));
  let all=segments(),score=null;const back=[],keys=localKeys(all),sets={},bases=[];
  [...new Set(keys)].forEach(k=>{sets[k]=options(k).map(c=>{let x=o.find(y=>y.name==c.name&&y.notes.join(',')===c.notes.join(','));if(!x){o.push(x={...c})}return {...x,w:c.w,ref:x}})});
  // GHAMMAZ: each maqam's main pivot/modulation note, in semitones above the tonic
  // (عجم ونهاوند بياخدوا نقلاتهم من جدول الكوردات الفعلي؛ صبا مقام غير منتظم وسايبينه من غير تحيز)
  const GHAMMAZ=[null,7,5,7,5,7,null];
  const move=(p,c,k)=>{
    if(p.ref===c.ref)return .18;
    const mi=k/12|0;
    if(mi>=2){
      const root=k%12,gh=GHAMMAZ[mi];
      if(c.r==root)return .08;
      if(gh!=null&&c.r==(root+gh)%12)return .05;
      return 0;
    }
    const table=mi?TR.min:TR.maj,root=k%12;
    const id=x=>(x.r-root+12)%12+(x.q=='m'?'m':''),v=table[id(p)+'>'+id(c)];
    return .08*Math.max(-2,v===undefined?-2:v);
  };
  all.forEach((g,b)=>{
    const h=hist(g),tot=h.reduce((a,c)=>a+c),base=bases[b]=sets[keys[b]].filter(c=>c.w);
    const fit=base.map((c,i)=>{
      let v=tot?(h[c.notes[0]]*1.1+h[c.notes[1]]+(h[c.notes[2]]||0)*.9)/tot+c.w*.12:c.w*.05;
      if((b==0||b==all.length-1)&&!i)v+=.2;
      if(tot){
        c.notes.forEach(n=>{const u=(n+2)%24;if(!c.notes.includes(u))v-=h[u]/tot*.7});
        let firstNote=null,lastNote=null;
        for(let k=Math.max(0,Math.round(g.s/hopT));k<Math.min(frames.length,Math.round(g.e/hopT));k++){
          const f=frames[k];
          if(f.midi===null||f.w<=.9)continue;
          const pitch=((Math.round(f.midi*2)%24)+24)%24;
          if(firstNote===null)firstNote=pitch;
          lastNote=pitch;
        }
        if(firstNote!==null)v+=c.notes.includes(firstNote)?.07:-.025;
        if(lastNote!==null)v+=c.notes.includes(lastNote)?(g.end||b===all.length-1?.27:.14):(g.end||b===all.length-1?-.09:-.04);
      }
      return v;
    });
    if(!score){score=fit;return}
    const from=[];
    score=base.map((c,i)=>{let best=-1e9,k=0;bases[b-1].forEach((q,j)=>{const v=score[j]+move(q,c,keys[b]);if(v>best){best=v;k=j}});from[i]=k;return best+fit[i]});
    back[b]=from;
  });
  let at=score.indexOf(Math.max(...score));const picks=[];
  for(let b=all.length-1;b>=0;b--){picks[b]=bases[b][at].ref;if(b)at=back[b][at]}
  all.forEach((g,b)=>g.key=keys[b]);
  if(free())for(let i=all.length-1;i>0;i--)if(picks[i]===picks[i-1]&&!all[i].first&&all[i].e-all[i-1].s<=8){all[i-1].e=all[i].e;all[i-1].end=all[i].end;all.splice(i,1);picks.splice(i,1)}
  segs=all;chords=picks.map((c,b)=>{
    const root=all[b].key%12,h=hist(all[b]),tot=h.reduce((a,x)=>a+x)||1,next=picks[b+1],dom=c.r==(root+7)%12&&c.q!='m';
    if(b==picks.length-1||all[b].key>=24)return c;
    if(dom&&next&&next.r==root){const x=find(c.r,all[b].e-all[b].s>1.8?'sus4':'7',c);if(x)return x}
    const x=find(c.r,c.q=='m'?'m7':(dom||c.r==(root+10)%12?'7':'maj7'),c);
    if(x&&b){const sev=x.notes[3];if(h[sev]/tot>.08||h[(sev+2)%24]/tot+h[(sev+22)%24]/tot<.16)return x}
    return c;
  });
  const moves=all.map((g,b)=>b&&g.key!==all[b-1].key?'عند الثانية '+Math.round(g.s)+' لـ'+MQ[g.key/12|0].n+' على '+N[g.key%12]:null).filter(Boolean);
  $('msg').textContent=moves.length?'نقلات المقام: '+moves.join('، '):'المقام والسرعة تخمين، عدّلهم لو مش مظبوطين.';
  $('bars').innerHTML='';
  chords.forEach((c,b)=>{
    const sel=document.createElement('select');sel.setAttribute('aria-label','الكورد رقم '+(b+1));
    o.forEach((x,i)=>sel.add(new Option(x.name,i)));sel.value=o.indexOf(c);
    sel.onchange=()=>{stop();chords[b]=o[sel.value];cur=b;preview(b)};sel.onfocus=()=>cur=b;$('bars').append(sel);
  });
}
const cache={},smp={piano:{},guitar:{}};
let ready;
function loadSamples(){
  return ready=ready||Promise.all(Object.entries(SF).flatMap(([k,set])=>Object.entries(set).map(async([m,d])=>{
    try{smp[k][m]=await ctx.decodeAudioData(Uint8Array.from(atob(d),c=>c.charCodeAt(0)).buffer)}catch(e){}
  })));
}
function sampled(midi,kind){
  const keys=Object.keys(smp[kind]);if(!keys.length)return null;
  const m=keys.reduce((a,b)=>Math.abs(b-midi)<Math.abs(a-midi)?b:a),x=smp[kind][m].getChannelData(0),step=2**((midi+tune-m)/12);
  const b=ctx.createBuffer(1,Math.floor((x.length-1)/step),smp[kind][m].sampleRate),y=b.getChannelData(0);
  let peak=0;
  for(let i=0;i<y.length;i++){const p=i*step,j=p|0;y[i]=x[j]+(x[j+1]-x[j])*(p-j);peak=Math.max(peak,Math.abs(y[i]))}
  for(let i=0;i<y.length;i++)y[i]*=.4/(peak||1);
  return b;
}
function note(midi,kind){
  const id=kind+midi;if(cache[id])return cache[id];
  const real=sampled(midi,kind);if(real)return cache[id]=real;
  const sr=ctx.sampleRate,f=440*2**((midi-69)/12),L=sr*4,b=ctx.createBuffer(1,L,sr),y=b.getChannelData(0);
  if(kind=='guitar'){
    const p=Math.round(sr/f);let z=0;for(let i=0;i<p;i++){z=(z+Math.random()-.5)/2;y[i]=z*1.6}
    for(let i=p;i<L;i++)y[i]=.498*(y[i-p]+y[i-p+1]);
  }else for(let i=0;i<L;i++){const t=i/sr,w=2*Math.PI*f*t;y[i]=.3*Math.min(1,t*200)*(Math.sin(w)*Math.exp(-1.6*t)+.4*Math.sin(2*w)*Math.exp(-3*t)+.15*Math.sin(3*w)*Math.exp(-5*t))}
  for(let i=0;i<2000;i++)y[L-1-i]*=i/2000;
  return cache[id]=b;
}
function src(b,when,dest,dur,vel=1,bright){
  const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;g.gain.value=vel;if(bright){const f=ctx.createBiquadFilter();f.frequency.value=bright;s.connect(f).connect(g)}else s.connect(g);
  g.connect(dest);s.start(when);
  if(dur){g.gain.setValueAtTime(vel,when+dur);g.gain.setTargetAtTime(0,when+dur,.11);s.stop(when+dur+.9)}
  sources.push(s);
}
let ir;
function room(){
  if(ir)return ir;
  const L=ctx.sampleRate*2.2|0;ir=ctx.createBuffer(2,L,ctx.sampleRate);
  for(let c=0;c<2;c++){const y=ir.getChannelData(c);for(let i=0;i<L;i++)y[i]=(Math.random()*2-1)*(1-i/L)**3}
  return ir;
}
const kit={};
function drum(k){
  if(kit[k])return kit[k];
  const sr=ctx.sampleRate,L=sr*(k=='dum'?.4:.18)|0,b=ctx.createBuffer(1,L,sr),y=b.getChannelData(0);
  let ph=0,prev=0;
  for(let i=0;i<L;i++){
    const t=i/sr,n=Math.random()*2-1,hp=n-prev;prev=n;
    if(k=='dum'){ph+=2*Math.PI*(55+70*Math.exp(-t*30))/sr;y[i]=Math.sin(ph)*Math.exp(-t*11)}
    else if(k=='tak')y[i]=(hp*.35+Math.sin(2*Math.PI*420*t)*.3)*Math.exp(-t*30);
    else y[i]=hp*.18*Math.exp(-t*70);
  }
  return kit[k]=b;
}
function energy(g){
  let e=0,n=0;
  for(let i=Math.max(0,Math.round(g.s/hopT));i<Math.min(frames.length,Math.round(g.e/hopT));i++)if(frames[i].midi!==null){e+=frames[i].e;n++}
  return n?e/n:0;
}
function styles(){
  const groups=[];
  for(let b=0;b<segs.length;b+=4)groups.push(energy({s:segs[b].s,e:segs[Math.min(b+3,segs.length-1)].e}));
  const sorted=[...groups].sort((a,b)=>a-b),lo=sorted[sorted.length/3|0],hi=sorted[sorted.length*2/3|0];
  return segs.map((g,b)=>{
    if(!b||b==segs.length-1)return'pad';
    if(segs.length<12)return b<segs.length/3?'pad':b<segs.length*2/3?'arp':'hit';
    const e=groups[b/4|0];return e>hi?'hit':e<=lo?'pad':'arp';
  });
}
function pad(m,t,end,vel,dest){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=440*2**((m+tune-69)/12);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vel,t+.35);g.gain.setValueAtTime(vel,Math.max(t+.35,end-.1));g.gain.linearRampToValueAtTime(0,end+.6);
  o.connect(g).connect(dest);o.start(t);o.stop(end+.65);sources.push(o);
}
let seed=1;
function play(rendering){
  if(!rendering){ctx.resume();seed=Date.now()%2147483646+1}
  let r=seed;const rnd=()=>(r=r*48271%2147483647)/2147483647;
vg=ctx.createGain();ig=ctx.createGain();vg.connect(ctx.destination);
  const lp=ctx.createBiquadFilter(),rv=ctx.createConvolver(),wet=ctx.createGain();
  lp.frequency.value=$('inst').value=='piano'?5200:4200;
  const low=ctx.createBiquadFilter();low.type='lowshelf';low.frequency.value=280;low.gain.value=3;rv.buffer=room();wet.gain.value=.12;
  ig.connect(low);low.connect(lp);lp.connect(ctx.destination);lp.connect(rv).connect(wet).connect(ctx.destination);levels();
  const t0=ctx.currentTime+.15,len=barLen(),off=+$('off').value||0,beats=+$('beats').value,beat=len/beats,kind=$('inst').value,choice=$('style').value,auto=choice=='auto'?styles():null,drums=$('drums').value;
  const dg=ctx.createGain();dg.gain.value=+$('iv').value*.5;dg.connect(ctx.destination);
  src(buf,t0,vg);
  const es=segs.map(energy),mid=[...es].sort((a,b)=>a-b)[es.length/2|0]||1;
  chords.forEach((c,b)=>{
    const g=segs[b],start=t0+g.s,end=t0+g.e,len=end-start,style=auto?auto[b]:choice;
    const beats=Math.max(1,Math.round(len/(barLen()/+$('beats').value))),beat=len/beats;
    const out=ctx.createGain();out.gain.value=es[b]?Math.min(1.2,Math.max(.65,Math.sqrt(es[b]/mid))):.75;out.connect(ig);
    if(drums&&b<chords.length){
      const pat=drums=='maq'?{0:'dum',1:'tak',3:'tak',4:'dum',6:'tak'}:{0:'dum',2:'tak',4:'dum',5:'dum',6:'tak'};
      for(let i=0;i<beats*2;i++){
        const t=start+i*beat/2;
        if(pat[i])src(drum(pat[i]),t,dg,0,style=='pad'?.5:1);
        if(style!='pad')src(drum('hat'),t,dg,0,i%2?.5:.8);
      }
    }
    const v=c.notes.map(n=>52+((n/2-52)%12+12)%12).sort((x,y)=>x-y);
    const bass=36+c.r+(c.r<4?12:0);
    const hit=(m,t,vel)=>{const at=t+rnd()*.012;src(note(m,kind),at,out,Math.max(.1,end-at),vel*(.9+rnd()*.2))};
    if(style=='responsive'){
      // Phrase-aware accompaniment: leave room for the singer, answer in vocal gaps,
      // and use instrument-specific articulation rather than a fixed loop.
      const voiceAt=t=>{
        const i=Math.round((t-t0)/hopT);let best=null,dist=99;
        for(let k=Math.max(0,i-2);k<=Math.min(frames.length-1,i+2);k++){
          const f=frames[k];if(!f||f.midi===null)continue;
          const d=Math.abs(k-i);if(d<dist){dist=d;best=f.midi}
        }
        return best;
      };
      const vocalDensityAt=t=>{
        const center=Math.round((t-t0)/hopT),radius=Math.max(1,Math.round(.18/hopT));
        let active=0,total=0;
        for(let k=Math.max(0,center-radius);k<=Math.min(frames.length-1,center+radius);k++){
          total++;if(frames[k]&&frames[k].midi!==null)active++;
        }
        return total?active/total:0;
      };
      const safeHit=(m,t,vel,dur)=>{
        const sung=voiceAt(t);let level=vel;
        if(sung!==null&&sung!==undefined){const distance=Math.abs(m-sung);if(distance<.75)level*=.48;else if(distance<1.5)level*=.72;}
        const at=t+rnd()*.009;
        src(note(m,kind),at,out,Math.max(.09,dur||grooveBeat*.72),level*(.92+rnd()*.16),kind=='piano'?4300:3300);
      };
      // Keep all chord sections aligned to one song-wide beat grid.
      const grooveBeat=60/(+$('bpm').value||90);
      const firstHalfBeat=Math.ceil((g.s-off)/grooveBeat*2-1e-6);
      const lastHalfBeat=Math.ceil((g.e-off)/grooveBeat*2-1e-6);
      // Separate the low foundation from the chord register.
      const right=kind=='piano'?v.map(m=>m+12):v.map(m=>m+5);
      const upper=[right[0],right[1],right[2]===undefined?right[0]+12:right[2]];
      const pianoShape=[upper[0],upper[1],upper[2],upper[1],upper[0]+12,upper[2]];
      safeHit(bass,start,.68,grooveBeat*.82);
      if(kind=='piano'){upper.forEach((m,j)=>safeHit(m,start+.025+j*.012,.27-j*.025,grooveBeat*.52));}
      else{[...right].reverse().forEach((m,j)=>safeHit(m,start+.025+j*.014,.24-j*.025,grooveBeat*.42));}
      for(let pulse=firstHalfBeat;pulse<lastHalfBeat;pulse++){
        const t=t0+off+pulse*grooveBeat/2;
        if(t<start+.055||t>=end-.025)continue;
        const down=pulse%2===0,beatNo=Math.floor(pulse/2),sung=voiceAt(t);
        const vocalBusy=vocalDensityAt(t);
        // Thin offbeat activity while a phrase is being sung; restore motion in the gaps.
        if(vocalBusy>.78&&!down&&(kind=='piano'||pulse%4===1))continue;
        if(kind=='guitar'){
          if(down){if(beatNo===2)safeHit(bass,t,.30,grooveBeat*.72);const accent=beatNo%2===0?.30:.23;right.forEach((m,j)=>safeHit(m,t+j*.014,accent*(1-j*.12),grooveBeat*.40));}
          else{[...right].reverse().forEach((m,j)=>safeHit(m,t+j*.012,.13*(1-j*.12),grooveBeat*.25));if(sung===null&&pulse<lastHalfBeat-1)safeHit(upper[0]+12,t+.065,.12,grooveBeat*.22);}
        }else{
          if(down&&(beatNo===0||beatNo===2)){if(beatNo===2)safeHit(bass,t,.34,grooveBeat*.78);upper.forEach((m,j)=>safeHit(m,t+j*.009,sung===null?.29:.19,grooveBeat*.46));}
          else{const m=pianoShape[pulse%pianoShape.length];safeHit(m,t,sung===null?.24:.14,grooveBeat*.34);}
          if(!down&&sung===null&&pulse%4===3)safeHit(upper[2]+12,t+.035,.15,grooveBeat*.27);
        }
      }
      // Detect genuine vocal rests and answer them with short chord-tone fills.
      let gapStart=-1,fills=0;
      const f0=Math.max(0,Math.floor(g.s/hopT)),f1=Math.min(frames.length,Math.ceil(g.e/hopT));
      for(let f=f0;f<=f1;f++){
        const voiced=f<f1&&frames[f].midi!==null;
        if(!voiced&&gapStart<0)gapStart=f*hopT;
        if((voiced||f===f1)&&gapStart>=0){
          const gapEnd=f*hopT,gapLen=gapEnd-gapStart;
          if(gapLen>=.34&&fills<3){
            const seq=kind=='piano'?[upper[0]+12,upper[1]+12,upper[2]+12,upper[1]+12]:[upper[0]+12,upper[1]+12,upper[2]+12];
            const spacing=kind=='piano'?.13:.17;
            for(let j=0;j<seq.length&&gapStart+.07+j*spacing<gapEnd-.04;j++)
              safeHit(seq[j],t0+gapStart+.07+j*spacing,kind=='piano'?.22:.18,.19);
            fills++;
          }
          gapStart=-1;
        }
      }
    }
    else if(style=='flow'){
      const soft=(m,t,vel)=>{
        const at=t-t0,i=Math.round(at/hopT);let sung=0,n=0,peak=0;
        for(let k=Math.max(0,i-12);k<i+12&&k<frames.length;k++){n++;if(frames[k].midi!==null){sung++;peak=Math.max(peak,frames[k].e)}}
        const singing=n?sung/n:0;
        const v=vel*(1.2-.45*singing)*(peak>(es[b]||1)*1.5?1.12:1)*(.92+rnd()*.16);
        const tail=b==chords.length-1?2:.03;
        const sn=frames[i]&&frames[i].midi;
        if(sn!==null&&sn!==undefined&&[1,11].includes((((m-Math.round(sn))%12)+12)%12))return;
        src(note(m,kind),t+rnd()*.012,out,Math.max(.15,end-t+tail),v,1400+Math.min(1,v*1.6)*5200);
      };
      const pick=l=>l[rnd()*l.length|0];
      soft(bass,start,.66);soft(bass+12,start,.42);
      const roll=.07;
      const scale12=MQ[g.key/12|0].sc.filter(d=>d%2==0).map(d=>(g.key%12+d/2)%12);
      const ninth=(c.r+2)%12,scale=MQ[g.key/12|0].sc;
      if(g.key<24&&c.q!='sus4'&&scale.includes(((ninth-g.key%12+12)%12)*2))soft(64+((ninth-64)%12+12)%12,start+v.length*roll+.05,.22);
      let repeat=0;for(let k=b-1;k>=0&&chords[k]===c;k--)repeat++;
      const patterns=[[0,1,2],[1,2,0],[2,0,1],[0,2,1]],order=patterns[repeat%patterns.length];
      order.forEach((idx,j)=>soft(v[idx],start+j*roll,.36));
      let last=g.s+.3,prev=null,turn=0;
      for(let f=Math.max(0,Math.round(g.s/hopT));f<Math.round(g.e/hopT)&&f<frames.length;f++){
        const m=frames[f].midi===null?null:Math.round(frames[f].midi);
        if(m!==null&&m!==prev){
          let hold=0;while(hold<7&&frames[f+hold]&&frames[f+hold].midi!==null&&Math.round(frames[f+hold].midi)==m)hold++;
          const at=f*hopT;
          if(hold>=6&&at-last>=.4){soft([v[1],v[2]||v[0]+12,v[0]+12,v[2]||v[1]][turn++%4],t0+at,.3);last=at}
        }
        prev=m;
      }
    }
    else if(style=='hit')for(let i=0;i<beats;i++)[bass,...v].forEach((m,j)=>src(note(m,kind),start+i*beat+j*(kind=='piano'?0:.018),out,beat*.95,i?.55:.75));
    else if(style=='pad'){hit(bass,start,.8);v.forEach((m,j)=>hit(m,start+(j+1)*.07,.65));hit(v[0]+12,start+len/2,.4)}
    else if(style=='strum'&&kind=='guitar'){
      for(let i=0;i<beats*2;i++){
        const down=i%2===0,t=start+i*beat/2,seq=down?[bass,...v]:[...v].reverse();
        seq.forEach((m,j)=>hit(m,t+j*.014,down?.62:.4));
      }
    }
    else if(style=='broken'&&kind=='piano'){
      const seq=[bass,...v,bass+12,...v.slice().reverse()];
      for(let i=0;i<beats*2;i++)hit(seq[i%seq.length],start+i*beat/2,i%2?.4:.58);
    }
    else if(kind=='piano'&&style!='padarp'&&style!='arp'&&style!='broken'&&style!='strum'){
      hit(bass,start,.8);hit(bass+12,start,.4);
      for(let i=0;i<beats;i++){
        if(i%2==0)v.forEach(m=>hit(m,start+i*beat,i?.35:.5));
        else{hit(v[2],start+i*beat,.3);hit(v[0]+12,start+i*beat+beat/2,.35)}
      }
    }
    else{
      if(style=='padarp')[bass+12,...v].forEach((m,j)=>pad(m,start,end,j?.03:.07,out));
      hit(bass,start,.8);
      const up=[v[0],v[1],v[2],v[0]+12,v[2],v[1]];
      for(let i=1;i<beats*2;i++)hit(up[(i-1)%up.length],start+i*beat/2,i%2?.45:.6);
    }
  });
  if(rendering)return;
  $('save').disabled=false;
  timer=setInterval(()=>{const t=ctx.currentTime-t0,b=segs.findIndex(g=>t>=g.s&&t<g.e);if(b>=0)cur=b;[...$('bars').children].forEach((e,i)=>e.classList.toggle('now',i==b));if(t>Math.max(buf.duration,segs[segs.length-1].e))stop()},80);
  $('play').textContent='وقّف';
}
function stop(){
  clearInterval(timer);timer=null;sources.forEach(s=>{try{s.stop()}catch(e){}});sources=[];
  if(ig){ig.disconnect();vg.disconnect()}
  [...$('bars').children].forEach(e=>e.classList.remove('now'));$('play').textContent='شغّل';
}
function levels(){if(ig){vg.gain.value=$('vv').value;ig.gain.value=$('iv').value*.38}}
$('play').onclick=()=>timer?stop():play();
function wavBlob(buffer){
  const channels=2,sr=buffer.sampleRate,frames=buffer.length;
  const bytes=new ArrayBuffer(44+frames*channels*2),v=new DataView(bytes);
  const write=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
  write(0,'RIFF');v.setUint32(4,36+frames*channels*2,true);write(8,'WAVE');write(12,'fmt ');
  v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,sr,true);
  v.setUint32(28,sr*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,frames*channels*2,true);
  const left=buffer.getChannelData(0),right=buffer.numberOfChannels>1?buffer.getChannelData(1):left;let o=44;
  for(let i=0;i<frames;i++)for(const x of [left[i],right[i]]){const z=Math.max(-1,Math.min(1,x));v.setInt16(o,z<0?z*32768:z*32767,true);o+=2}
  return new Blob([bytes],{type:'audio/wav'});
}
$('save').onclick=async()=>{
  stop();const btn=$('save'),live=ctx;btn.disabled=true;$('msg').textContent='بجهز ملف WAV…';
  try{
    if(!segs.length)throw new Error('no-segments');
    const sr=44100,off=new OfflineAudioContext(2,Math.ceil((segs[segs.length-1].e+2.5)*sr),sr);
    let done;try{ctx=off;play(true);done=off.startRendering()}finally{ctx=live}
    const out=await done,blob=wavBlob(out),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='kawrdat-accompaniment.wav';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    $('msg').textContent='جهزت ملف WAV وبدأ التحميل.';
  }catch(e){console.error(e);$('msg').textContent='ماقدرتش أجهز الملف. جرّب تشغيل المصاحبة الأول.'}
  finally{btn.disabled=false}
};
$('vv').oninput=$('iv').oninput=levels;
function updateStyleOptions(){
  const piano=$('inst').value==='piano';
  $('style').querySelector('[value="broken"]').disabled=!piano;
  $('style').querySelector('[value="strum"]').disabled=piano;
  if($('style').selectedOptions[0].disabled)$('style').value='flow';
}
$('inst').onchange=()=>{stop();updateStyleOptions()};
updateStyleOptions();
$('style').onchange=$('drums').onchange=harmonise;
$('key').onchange=()=>{renderKeySuggestions();harmonise()};
['bpm','beats','off'].forEach(i=>$(i).onchange=harmonise);
let rec,clicks,asking=false;
function click(t,strong){
  const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=strong?3600:3000;
  g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);
  o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.06);
}
const newCtx=()=>ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();
const noMic='المايك مش متاح هنا. افتح الصفحة من المتصفح، أو سجّل بمسجل الموبايل وارفع الملف.';
$('rec').onclick=async()=>{
  if(rec){rec.stop();return}
  if(asking)return;asking=true;stop();newCtx().resume();
  let stream;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}
  catch(e){$('msg').textContent=noMic;asking=false;return}
  let parts=[],r;
  try{r=new MediaRecorder(stream)}catch(e){stream.getTracks().forEach(t=>t.stop());$('msg').textContent=noMic;asking=false;return}
  const mode=$('metro').value,metro=!!mode,bpm=Math.min(180,Math.max(50,+$('mbpm').value||80)),beats=+$('mbeats').value,beat=60/bpm;
  const known=metro?{bpm,beats,off:.1+beats*beat,sound:mode=='sound'}:null;
  let n=0,limit;
  r.ondataavailable=e=>parts.push(e.data);
  r.onstop=()=>{
    clearInterval(clicks);clearTimeout(limit);$('lamp').hidden=true;stream.getTracks().forEach(t=>t.stop());rec=null;asking=false;
    $('rec').textContent='سجّل';$('file').disabled=false;
    load(new Blob(parts,{type:r.mimeType}),known);
  };
  rec=r;r.start();$('rec').textContent='وقّف التسجيل';$('file').disabled=true;$('panel').hidden=true;
  $('msg').textContent=metro?'بيسجل… استنى عدّة المترونوم الأولى وبعدها غني.':'بيسجل… غني دلوقتي.';
  if(metro){
    const t0=ctx.currentTime+.1;
    const lamp=$('lamp');lamp.hidden=mode!='light';
    const tick=()=>{
      if(mode=='sound'){while(t0+n*beat<ctx.currentTime+.3){click(t0+n*beat,n%beats==0);n++}return}
      const e=ctx.currentTime-t0;if(e<0)return;
      const i=Math.floor(e/beat),on=e%beat<.15;
      lamp.textContent=i%beats+1;lamp.style.background=on?'var(--acc)':'transparent';lamp.style.color=on?'var(--on)':'var(--ink)';
    };
    tick();clicks=setInterval(tick,25);
  }
  limit=setTimeout(()=>r.stop(),290000);
};
let raw,clickInfo;
function cleanClicks(b,info){
  const sr=b.sampleRate,x=b.getChannelData(0),out=ctx.createBuffer(1,x.length,sr),y=out.getChannelData(0),beat=60/info.bpm;
  y.set(x);
  const both=x.slice(),w=2*Math.PI*1800/sr,al=Math.sin(w)/1.414,co=Math.cos(w),b0=(1-co)/2/(1+al),a1=-2*co/(1+al),a2=(1-al)/(1+al);
  for(let k=0;k<4;k++){
    let x1=0,x2=0,y1=0,y2=0;
    for(let i=0;i<both.length;i++){const u=both[i],v=b0*(u+2*x1+x2)-a1*y1-a2*y2;x2=x1;x1=u;y2=y1;y1=v;both[i]=v}
  }
  const power=(t,f)=>{let re=0,im=0;const s0=Math.round(t*sr);for(let i=0;i<sr*.04&&s0+i<x.length;i++){re+=x[s0+i]*Math.cos(2*Math.PI*f*i/sr);im+=x[s0+i]*Math.sin(2*Math.PI*f*i/sr)}return re*re+im*im};
  let lag=0,best=0;
  for(let d=0;d<.6;d+=.01){let e=0;for(let n=0;n<16&&.1+n*beat+d<b.duration;n++)e+=power(.1+n*beat+d,n%info.beats?3000:3600);if(e>best){best=e;lag=d}}
  for(let n=0;.1+n*beat+lag<b.duration;n++){
    const s0=Math.round((.1+n*beat+lag-.04)*sr),L=Math.round(.22*sr),ramp=.01*sr;
    for(let i=0;i<L&&s0+i<x.length;i++){if(s0+i<0)continue;const m=Math.min(1,i/ramp,(L-i)/ramp);y[s0+i]=x[s0+i]*(1-m)+both[s0+i]*m}
  }
  return out;
}
$('clean').onclick=()=>{
  stop();const on=buf===raw;buf=on?cleanClicks(raw,clickInfo):raw;
  $('clean').textContent=on?'رجّع التسجيل الأصلي':'امسح التكة من التسجيل';
};
async function load(f,known){
  stop();$('panel').hidden=true;$('msg').textContent='بحدد نغمات صوتك… ممكن ياخد شوية، متقفلش الصفحة.';
  try{
    newCtx();
    const b=await ctx.decodeAudioData(await f.arrayBuffer());
    if(b.duration>300){$('msg').textContent='التسجيل أطول من ٥ دقايق. ارفع جزء أقصر.';return}
    await loadSamples();buf=b;for(const k in cache)delete cache[k];await new Promise(r=>setTimeout(r,50));analyse();await refine();weigh();raw=buf;clickInfo=known&&known.sound?known:null;$('clean').hidden=!clickInfo;$('clean').textContent='امسح التكة من التسجيل';
    if(!frames.some(f=>f.midi!==null)){$('msg').textContent='مالقتش نغمات واضحة. سجّل في مكان هادي وقرّب من المايك.';return}
    $('key').value=findKey();keyChoices=keyCandidates();$('keyConfidence').textContent='أقرب 3 مقامات للتسجيل: '+keyChoices.map(c=>c.label).join('، ');renderKeySuggestions();$('bpm').value=known?known.bpm:findTempo();if(known)$('beats').value=known.beats;
    const first=frames.findIndex(f=>f.midi!==null);$('off').value=(known?known.off:first*hopT).toFixed(2);
    $('save').disabled=true;$('panel').hidden=false;harmonise();
  }catch(err){$('msg').textContent='التسجيل ماتفتحش. جرّب تاني أو ارفع MP3 أو WAV.'}
}
$('file').onchange=e=>{const f=e.target.files[0];if(f)load(f)};
