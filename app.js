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
  frames.forEach(f=>{if(f.midi!==null)bins[((Math.round(f.midi*20)%20)
…[1 chars truncated — re-run with head/grep/tail for full output]…
.5)/2;y[i]=z*1.6}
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
      const safeHit=(m,t,vel,dur)=>{
        const sung=voiceAt(t);
        if(sung!==null&&sung!==undefined){
          const d=Math.abs((m-sung)%12),pc=Math.min(d,12-d);
          if(pc<1.15)return;
        }
        const at=t+rnd()*.009;
        src(note(m,kind),at,out,Math.max(.09,dur||beat*.72),vel*(.92+rnd()*.16),kind=='piano'?4300:3300);
      };
      // Establish the harmony without masking the first sung syllable.
      safeHit(bass,start,.72,beat*.9);
      if(beats>=3)safeHit(bass+12,start+beat*2,.34,beat*.55);
      const pianoShape=[v[0],v[1],v[2]||v[0]+12,v[1],v[0]+12,v[2]||v[1]];
      for(let i=0;i<beats*2;i++){
        const t=start+i*beat/2,down=i%2===0,beatNo=Math.floor(i/2),sung=voiceAt(t);
        if(kind=='guitar'){
          const seq=down?[bass,...v]:[...v].reverse();
          seq.forEach((m,j)=>safeHit(m,t+j*.012,down?(beatNo%2===0?.36:.29):.19,beat*.34));
          if(!down&&sung===null&&i<beats*2-1)safeHit(v[0]+12,t+.055,.16,beat*.28);
        }else{
          if(down&&(beatNo===0||beatNo===2)){
            v.forEach((m,j)=>safeHit(m,t+j*.004,sung===null?.34:.22,beat*.48));
          }else{
            const m=pianoShape[i%pianoShape.length];
            safeHit(m,t, sung===null?.30:.17,beat*.36);
          }
          if(!down&&sung===null&&i%4===3)safeHit(v[2]||v[0]+12,t+.035,.19,beat*.3);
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
            const seq=kind=='piano'?[v[0]+12,v[1]+12,v[2]+12,v[1]+12]:[v[0]+12,v[1]+12,v[2]+12];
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
