// Presets use the same normalized controls as the manual editor.
export const controls = {
  exposure:"Exposure",contrast:"Contrast",saturation:"Saturation",highlights:"Highlights",shadows:"Shadows",
  temperature:"Warmth",tint:"Tint",grain:"Grain",sharp:"Sharpness",vignette:"Vignette",split:"RGB split",
  invert:"Negative",solar:"Solarize",dots:"Halftone",wear:"Distress",fade:"Fade"
};
export const positive=new Set(["grain","sharp","vignette","split","invert","solar","dots","wear","fade"]);
export const looks=[{name:"Original",family:"",params:{}}];
const group=(family,entries)=>entries.forEach(([name,params])=>looks.push({family,name,params}));
const duo=(low,high,params={})=>({low,high,duo:true,...params});
group("Hardcore",[
  ["Pit flash",{contrast:56,exposure:16,shadows:-33,sharp:45,grain:15}],
  ["Blackout",{contrast:65,saturation:-100,highlights:24,shadows:-42,grain:26}],
  ["Feedback",{contrast:48,split:45,saturation:26,grain:38}],
  ["Crowd crush",{contrast:40,temperature:34,saturation:-48,vignette:68,sharp:55}],
  ["Hard light",{contrast:70,highlights:55,shadows:-20,saturation:24}]
]);
group("Photocopy",[
  ["Xerox",duo("#090909","#fffdf1",{contrast:95,grain:34,wear:35})],
  ["Newsprint",duo("#191713","#eee4cc",{dots:76,contrast:33,grain:14})],
  ["Carbon",duo("#151528","#ddd8d9",{contrast:74,sharp:65,wear:20})],
  ["Dry toner",{saturation:-100,contrast:85,grain:80,fade:18,wear:66}],
  ["Dot matrix",duo("#08080c","#fbfaf8",{dots:100,contrast:14})]
]);
group("Negative",[
  ["Inverted",{invert:100}],["Solar burn",{solar:100,contrast:28,saturation:24}],
  ["Silver",{invert:100,saturation:-100,contrast:35,grain:20}],
  ["X-ray",duo("#071024","#b5faff",{invert:100,contrast:22})],
  ["Bleach",{solar:78,invert:86,temperature:-14,split:28,contrast:32}]
]);
group("Duotone",[
  ["Bubblegum",duo("#070507","#ffb7cb",{contrast:44})],
  ["Cyan ink",duo("#080d14","#5cf5ff",{contrast:48})],
  ["Blood red",duo("#100003","#fe2139",{contrast:55})],
  ["Acid",duo("#110b23","#ceff11",{contrast:32})],
  ["Ultraviolet",duo("#1d003e","#ff907a",{contrast:38})],
  ["Pink negative",duo("#110915","#ffc0d5",{invert:100,contrast:45})]
]);
group("Film",[
  ["35mm",{grain:38,contrast:16,temperature:14,fade:13,highlights:-16}],
  ["Disposable",{grain:33,tint:-22,contrast:32,exposure:12,vignette:45}],
  ["Expired",{fade:55,temperature:27,tint:26,saturation:-27,grain:38}],
  ["Midnight",{temperature:-46,tint:-12,exposure:-21,shadows:22,grain:24}],
  ["Stage gold",{temperature:52,contrast:14,highlights:-22,fade:22,grain:23}]
]);
group("Grunge",[
  ["Flypaper",{wear:62,grain:54,temperature:34,contrast:30,saturation:-52}],
  ["Scuffed",{wear:94,grain:22,split:18,contrast:22}],
  ["Rust",duo("#190e09","#e17c47",{wear:58,grain:45,contrast:34})],
  ["Ink bleed",{wear:38,dots:52,contrast:74,saturation:-85,grain:25}],
  ["Basement",{wear:44,shadows:-41,tint:-32,vignette:73,grain:42}]
]);
group("Live Show",[
  ["Red room",{temperature:72,tint:48,saturation:72,contrast:26}],
  ["Blue hour",{temperature:-85,tint:12,contrast:33,saturation:50}],
  ["Neon",{saturation:88,tint:42,split:22,contrast:40}],
  ["Laser",{temperature:-40,tint:-44,highlights:27,contrast:41,split:55}],
  ["Strobe",{contrast:55,exposure:32,vignette:55,sharp:45,saturation:14}]
]);
group("Editorial",[
  ["Monochrome",{saturation:-100,contrast:24,grain:14}],
  ["Matte",{saturation:-28,fade:36,shadows:14,highlights:-20}],
  ["Press pass",{saturation:-100,grain:28,contrast:50,sharp:35,vignette:27}],
  ["Cool print",{temperature:-24,highlights:-30,saturation:-15,fade:12}],
  ["Soft proof",{tint:16,temperature:18,saturation:-42,exposure:10,fade:21}]
]);
export const enabled=f=>!!(f && f.amount && Object.keys(f.params).length);
const rgb=hex=>[1,3,5].map(n=>parseInt(hex.slice(n,n+2),16));
const clamp=v=>v<0?0:v>255?255:v;
const surface=(width,height)=>Object.assign(document.createElement("canvas"),{width,height});

// One color pass. Texture coordinates are tied to the output, never to a clock.
export function grade(canvas,f) {
  if(!enabled(f)) return canvas;
  const {width:w,height:h}=canvas;
  const g=canvas.getContext("2d",{willReadFrequently:true});
  const img=g.getImageData(0,0,w,h), d=img.data;
  const p=f.params, a=f.amount/100;
  const {exposure=0,contrast=0,saturation=0,highlights=0,shadows=0,temperature=0,tint=0,
    grain=0,sharp=0,vignette=0,split=0,invert=0,solar=0,dots=0,wear=0,fade=0}=p;
  const low=rgb(p.low||"#080808"),high=rgb(p.high||"#ffe9c3");
  const tone=new Float32Array(256),mono=new Float32Array(256);
  const gain=2**(exposure/55), slope=(101+contrast)/(101-contrast*.85);
  const sat=1+saturation*(saturation<0 ? .01 : .012);
  for(let i=0;i<256;i++){
    let v=(i*gain-127.5)*slope+127.5;
    v+=invert*.01*(255-2*v);
    v+=solar*.01*(255-Math.abs(2*v-255)-v);
    tone[i]=clamp(v);
    mono[i]=(shadows*(1-i/255)**2+highlights*(i/255)**2)*.92;
  }
  const src=sharp||split?d.slice():d;
  const stride=w*4, shift=split?Math.max(1,Math.round(w*split/5300)):0;
  const step=Math.max(2,w/107);
  const dotX=Float32Array.from({length:w},(_,i)=>Math.cos(i*6.283/step)*63);
  const scratches=new Float32Array(w);
  let hash=113;
  const noise=()=>{hash=Math.imul(1664525,hash)+1013904223|0;return hash/4294967296;};
  if(wear) for(let k=0;k<10;k++) scratches[Math.floor((noise()+.5)*w)]=noise()*1.7;
  for(let y=0,i=0;y<h;y++) {
    const vy=(y/h-.5)**2, dotY=Math.sin(y*6.283/step)*63;
    const streak=wear&&noise()>.496?noise():0;
    for(let x=0;x<w;x++,i+=4) {
      if(!d[i+3]) continue;
      let r=tone[src[x>=shift?i-shift*4:i]], b=tone[src[x+shift<w?i+shift*4+2:i+2]], green=tone[src[i+1]];
      const l=(r*.2126+green*.7152+b*.0722)|0;
      let light=mono[l];
      if(sharp&&x&&y&&x<w-1&&y<h-1) light+=(src[i+1]-(src[i-3]+src[i+5]+src[i-stride+1]+src[i+stride+1])*.25)*sharp*.029;
      if(grain) light+=grain*noise()*1.24;
      if(wear) light+=wear*(scratches[x]+streak+(noise()>.485?noise()*3:0)+noise()*.24);
      if(vignette) light-=vignette*3.6*((x/w-.5)**2+vy);
      if(dots) light+=(clamp((l-125+dotX[x]+dotY)*9+127)-l)*dots*.01;
      if(p.duo) {
        const t=clamp(l+light)/255;
        r=low[0]+(high[0]-low[0])*t; green=low[1]+(high[1]-low[1])*t; b=low[2]+(high[2]-low[2])*t;
      } else {
        r=l+(r-l)*sat+light;green=l+(green-l)*sat+light;b=l+(b-l)*sat+light;
      }
      const base=fade*.82, roll=1-fade*.004;
      d[i]+=a*(clamp((r+temperature*.68+tint*.24)*roll+base)-d[i]);
      d[i+1]+=a*(clamp((green-tint*.54)*roll+base)-d[i+1]);
      d[i+2]+=a*(clamp((b-temperature*.68+tint*.24)*roll+base)-d[i+2]);
    }
  }
  g.putImageData(img,0,0);
  return canvas;
}

// Reuse static grades while rendering video. Keep memory bounded on phones.
const cache=new Map();
let scratch;
export function clearGrades(){ cache.clear(); scratch=null; }
export function processed(source,filter,maxSize,isStatic=false,sample=false) {
  if(!enabled(filter)) return source;
  const sw=source.displayWidth||source.naturalWidth||source.videoWidth||source.width;
  const sh=source.displayHeight||source.naturalHeight||source.videoHeight||source.height;
  const ratio=Math.min(1,maxSize/Math.max(sw,sh));
  const w=Math.max(1,Math.round(sw*ratio)),h=Math.max(1,Math.round(sh*ratio));
  const old=cache.get(source);
  if(isStatic && old?.filter===filter && old.canvas.width===w && old.canvas.height===h) return old.canvas;
  // Dynamic frames are consumed immediately by drawLayoutSlot.
  const out=isStatic ? old?.canvas||surface(w,h) : (scratch??=surface(w,h));
  if(out.width!==w||out.height!==h){out.width=w;out.height=h;}
  const ctx=out.getContext("2d",{willReadFrequently:true});
  ctx.clearRect(0,0,w,h);
  if(sample) source.draw(ctx,0,0,w,h);
  else ctx.drawImage(source,0,0,w,h);
  grade(out,filter);
  if(isStatic) {
    if(cache.size>=10&&!old) cache.delete(cache.keys().next().value);
    cache.set(source,{canvas:out,filter});
  }
  return out;
}
