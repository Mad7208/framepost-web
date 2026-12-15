// Coordinates are fractions of the slide. Angles are in display space.
export const series = ["Ripped Magazine","DIY Punk Zine","Shredded","Paste-Up","Breakout"];
const names = [
  "Double Spread","Cover Strip","Off Register","Centerfold",
  "Flyer Wall","Stapled","Stage Left","Mosh Pit",
  "Shards","Fault Line","Ribbons","Crosscut",
  "Tour Poster","Wheatpaste","Ticket Stub","Overprint",
  "Stage Dive","Headliner","Front Row","Backlight"
];
export const newLayouts = names.map((name,i)=>({
  name,id:name.toLowerCase().replaceAll(" ","-"),category:"torn",series:series[Math.floor(i/4)]
}));

export function tornPlan(id,n) {
  const k=newLayouts.findIndex(t=>t.id===id);
  if(k<0) return null;
  const frames=[];
  function add(x,y,width,height,rotation=0,shape="torn",frame) {
    if(frames.length<n) frames.push({x,y,width,height,rotation,shape,z:frames.length+2,...(frame?{frame}:{})});
  }
  function row(x,y,w,h,num,angle=0,shape="torn") {
    for(let i=0;i<num;i++) add(x+i*w/num-.008,y,w/num+.016,h,angle*(i%2?1:-1),shape);
  }
  function col(x,y,w,h,num,angle=0) {
    for(let i=0;i<num;i++) add(x,y+i*h/num-.01,w,h/num+.02,angle*(i%2?1:-1));
  }
  if(n===1) add(.015,.015,.97,.97,0,k%2?"rip-bottom":"torn");
  else switch(k) {
    case 0:
      add(-.025,-.035,1.05,.67,-3,"rip-bottom");
      row(-.02,.49,1.04,.56,n-1,2,"rip-top");break;
    case 1:
      add(0,0,1,1,0,"rect");row(-.03,.105,1.06,.34,n-1,-4,"rip-bottom");break;
    case 2:
      add(.03,.055,.645,.89,3);
      col(.54,.12,.455,.815,n-1,6);break;
    case 3:
      add(-.04,-.06,.82,.79,-4);add(.24,.32,.8,.73,4);
      row(.01,.38,.98,.245,n-2,2);break;
    case 4:
      add(.04,.015,.87,.595,-8);add(.105,.425,.85,.56,9);
      [[.58,.1,.41,.32,12],[.01,.58,.4,.35,-13],[.06,.33,.39,.23,6],[.54,.55,.43,.27,-7]].forEach(a=>add(...a));break;
    case 5:
      add(.045,.04,.91,.92,0,"torn");
      col(.055,.06,.4,.88,n-1,5);break;
    case 6:
      add(-.03,.04,.89,.96,-3);add(.55,-.025,.49,.81,6);
      row(.02,.675,.96,.32,n-2,6);break;
    case 7:
      add(.015,.095,.94,.775,-11);
      [[.2,.17,.61,.65,15],[.55,.02,.42,.33,-5],[.025,.62,.44,.36,5],[.045,.075,.3,.34,-8],[.59,.61,.39,.35,10]].forEach(a=>add(...a));break;
    case 8:
      for(let i=0;i<n;i++) add(i/n-.04,-.07,1/n+.08,1.14,7);break;
    case 9:
      add(-.03,-.03,.745,1.06,-3);
      for(let i=0;i<n-1;i++) add(.58+i*.44/(n-1),-.06,.44/(n-1)+.045,1.12,-5);break;
    case 10:
      add(0,0,1,1,0,"rect");
      for(let i=0;i<n-1;i++) add((i+1)/n-.24/n,-.025,.52/n,1.05,-4);break;
    case 11:
      row(-.025,-.03,1.05,.77,n-1,3);
      add(-.08,.57,1.16,.52,-8,"rip-top");break;
    case 12:
      add(.15,.025,.84,.915,5);add(.025,.05,.54,.52,-9);
      row(.025,.625,.95,.35,n-2,6);break;
    case 13:
      add(.01,.015,.97,.97,-1);add(.145,.21,.72,.58,-6,"torn","inset");
      [[.59,.62,.38,.31,9],[.04,.04,.39,.26,7],[.04,.675,.33,.27,-4],[.65,.05,.33,.27,-8]].forEach(a=>add(...a));break;
    case 14:
      add(0,0,1,1,0,"rect");add(-.06,.61,1.12,.23,11);
      row(.04,.035,.92,.32,n-2,5);break;
    case 15:
      add(.04,.035,.92,.655,6,"rip-bottom");
      add(.015,.42,.98,.54,-6,"rip-top");
      row(.04,.36,.92,.255,n-2,5);break;
    case 16:
      add(0,0,1,1,0,"rect");
      row(.035,.06,.93,.38,n-1,2,"torn");break;
    case 17:
      add(0,0,1,1,0,"rect");add(.055,.575,.89,.36,-3,"torn","inset");
      row(.015,.03,.97,.24,n-2,2);break;
    case 18:
      add(0,0,1,1,0,"rect");add(.025,.04,.43,.48,-4,"torn","inset");
      col(.57,.05,.4,.88,n-2,4);break;
    case 19:
      add(0,0,1,1,0,"rect");add(.52,.055,.445,.89,3,"torn","inset");
      col(.03,.06,.45,.85,n-2,3);break;
  }
  return {slots:frames,decor:[]};
}

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const axes=[["x","width"],["y","height"]];
export function snapMove(slot,others,box,enabled) {
  const guides=[];
  for(const [axis,size] of axes) {
    const span=slot[size];
    let pos=slot[axis];
    if(enabled) {
      const targets=[.5,0,1];
      for(const s of others) targets.push(s[axis],s[axis]+s[size]/2,s[axis]+s[size]);
      let delta=6/box[size],guide;
      for(const t of targets) for(const a of [0,.5,1]) {
        const diff=t-pos-a*span;
        if(Math.abs(diff)<Math.abs(delta)){ delta=diff;guide=t; }
      }
      if(guide!==undefined) { pos+=delta; guides.push({axis,at:guide}); }
    }
    slot[axis]=clamp(pos,.04-span,.96);
  }
  return guides;
}

// Keep the opposite edge fixed in the rotated frame's own coordinate system.
export function resize(slots,index,handle,dx,dy,box,link,locked) {
  const s=slots[index], angle=s.rotation*Math.PI/180;
  const c=Math.cos(angle),sn=Math.sin(angle);
  const local=[(dx*c+dy*sn)/box.width,(dy*c-dx*sn)/box.height];
  const shift=[0,0];
  axes.forEach(([axis,size],k)=>{
    const start=handle.includes(k?"n":"w"), end=handle.includes(k?"s":"e");
    if(!start&&!end)return;
    const dir=start?-1:1, edge=s[axis]+(end?s[size]:0);
    const other=k?"x":"y",len=k?"width":"height";
    const adjacent=slots.filter((r,i)=>i!==index && link && !r.rotation && !s.rotation &&
      Math.abs(r[axis]+(start?r[size]:0)-edge)<.0005 &&
      Math.min(s[other]+s[len],r[other]+r[len])-Math.max(s[other],r[other])>.001);
    const min=Math.min(.075,s[size]);
    let amount=clamp(dir*local[k],min-s[size],3-s[size]);
    for(const r of adjacent) amount=Math.min(amount,Math.max(0,r[size]-.065));
    if(adjacent.some(r=>locked(slots.indexOf(r)))) amount=0;
    for(const r of adjacent) {
      if(end) r[axis]+=amount;
      r[size]-=amount;
    }
    s[size]+=amount;
    shift[k]=dir*amount*box[size]/2;
    s[axis]-=amount/2;
  });
  s.x+=(shift[0]*c-shift[1]*sn)/box.width;
  s.y+=(shift[0]*sn+shift[1]*c)/box.height;
}
