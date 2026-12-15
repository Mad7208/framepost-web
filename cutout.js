// Crop and selection are independent. Keep the mask in uncropped source coordinates.
const $ = id => document.getElementById(id);
const limit = (x,a,b) => Math.max(a,Math.min(x,b));
const canvas = (w,h) => Object.assign(document.createElement("canvas"),{width:w,height:h});
const png = c => new Promise((resolve,reject) => c.toBlob(b => b ? resolve(b) : reject(Error("Could not save mask.")),"image/png"));
const defaults = { mode:"break", front:true, stroke:0, color:"#ffffff", shadow:0, soft:14 };
const root = new URL("./vendor/mediapipe/", import.meta.url).href;
let engine, currentModel;
async function segment(source, point) {
  const name = point ? "magic_touch" : "selfie_segmenter";
  if (currentModel !== name || !engine) {
    engine?.close();
    engine = null;
    const {FilesetResolver,InteractiveSegmenter,ImageSegmenter} = await import(root+"vision_bundle.mjs");
    const files = await FilesetResolver.forVisionTasks(root+"wasm");
    const task = point ? InteractiveSegmenter : ImageSegmenter;
    engine = await task.createFromOptions(files,{
      baseOptions:{modelAssetPath:root+name+".tflite",delegate:"CPU"},
      outputConfidenceMasks:true,outputCategoryMask:false
    });
    currentModel = name;
  }
  const scale = Math.min(1,768/Math.max(source.naturalWidth,source.naturalHeight));
  const input = canvas(Math.max(1,Math.round(source.naturalWidth*scale)),Math.max(1,Math.round(source.naturalHeight*scale)));
  input.getContext("2d").drawImage(source,0,0,input.width,input.height);
  const result = point ? engine.segment(input,{keypoint:point}) : engine.segment(input);
  try {
    const mask = result.confidenceMasks.at(-1);
    const scores = mask.getAsFloat32Array();
    const c = canvas(mask.width,mask.height);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(c.width,c.height);
    let area=0;
    for (let i=0;i<scores.length;i++) {
      const alpha = limit((scores[i]-.32)/.36,0,1);
      img.data[4*i+3] = Math.round(alpha*255);
      area += alpha;
    }
    if (area < scores.length*.0005 || area > scores.length*.9995) throw Error("empty");
    ctx.putImageData(img,0,0);
    return c;
  } finally {
    result.close();
    input.width = input.height = 1;
  }
}

function composite(source,mask,options,target) {
  const {width:w,height:h} = mask;
  const ctx=target.getContext("2d");
  ctx.clearRect(0,0,w,h);
  ctx.save();
  const ratio=Math.max(w,h)/1080;
  if (options.shadow) {
    ctx.shadowColor="rgba(0,0,0,"+options.shadow/100+")";
    ctx.shadowBlur=options.soft*ratio;
    ctx.shadowOffsetY=ratio*9;
    ctx.drawImage(mask,0,0);
    ctx.shadowColor="transparent";
    ctx.globalCompositeOperation="destination-out";
    ctx.drawImage(mask,0,0);
    ctx.globalCompositeOperation="source-over";
  }
  const subject = canvas(w,h), sc = subject.getContext("2d");
  if (options.stroke>0) {
    const r=options.stroke*ratio, steps=Math.max(18,Math.ceil(r*2));
    for(let i=0;i<steps;i++) {
      const a=i*Math.PI*2/steps;
      sc.drawImage(mask,Math.cos(a)*r,Math.sin(a)*r);
    }
    sc.globalCompositeOperation="source-in";
    sc.fillStyle=options.color;
    sc.fillRect(0,0,w,h);
    ctx.drawImage(subject,0,0);
    sc.globalCompositeOperation="source-over";
    sc.clearRect(0,0,w,h);
  }
  sc.drawImage(source,0,0,w,h);
  sc.globalCompositeOperation="destination-in";
  sc.drawImage(mask,0,0);
  ctx.drawImage(subject,0,0);
  subject.width=subject.height=1;
  ctx.restore();
}

export async function restoreCutout(source, saved) {
  if (!saved) return null;
  const mask=await createImageBitmap(saved.mask);
  const rendered=canvas(mask.width,mask.height);
  try {
    composite(source,mask,saved,rendered);
    const url=URL.createObjectURL(await png(rendered));
    const image=new Image();
    image.src=url;
    try { await image.decode(); } catch (e) { URL.revokeObjectURL(url); throw e; }
    return {...saved,url,image};
  } finally { mask.close(); rendered.width=rendered.height=1; }
}

export function savedCutout(cut) {
  if (!cut) return null;
  const {image,url,...saved}=cut;
  return saved;
}

export async function editCutout(item, bounds, apply, renderProof) {
  const dialog=$("cutDialog"), stage=$("cutStage"), view=$("cutView");
  const source=item.image;
  const scale=Math.min(1,1536/Math.max(source.naturalWidth,source.naturalHeight));
  const w=Math.max(1,Math.round(source.naturalWidth*scale)), h=Math.max(1,Math.round(source.naturalHeight*scale));
  const mask=canvas(w,h), ctx=mask.getContext("2d",{willReadFrequently:true});
  const visible=view.getContext("2d");
  const slide=canvas(1,1);
  slide.id="cutSlide";
  slide.hidden=true;
  stage.append(slide);
  view.width=w; view.height=h;
  view.style.setProperty("--ratio",w/h);
  const options={...defaults,...savedCutout(item.cut)};
  if (options.mask) {
    const previous=await createImageBitmap(options.mask);
    ctx.drawImage(previous,0,0,w,h);
    previous.close();
  }
  let brush="pick", proof=false, style=false, busy=false, closed=false, zoom=1, dx=0,dy=0;
  let activeStroke=null, pinch=null, dirty=false, frame=0;
  const pointers=new Map(), history=[], future=[];
  const buttons=selector=>[...dialog.querySelectorAll(selector)];
  const say = text => { $("cutMessage").textContent=text; };
  const hint=()=>say(style ? "Adjust the edge, then tap Style to return." :
    proof ? "Slide preview · Tap Edit to refine." :
    brush==="pick" ? "Tap a subject to select it. Pinch to zoom." :
    brush==="erase" ? "Brush away unwanted areas. Pinch to zoom." :
    "Paint over the part you want to keep. Pinch to zoom.");
  function controls() {
    for (const el of buttons("button,input")) el.disabled=busy && el.id!=="cutCancel";
    $("cutUndo").disabled=busy||!history.length;
    $("cutRedo").disabled=busy||!future.length;
    $("cutRemove").hidden=!item.cut;
    for (const el of buttons("[data-brush]")) el.setAttribute("aria-pressed",!style && !proof && brush===el.dataset.brush);
    for (const el of buttons("[data-cut-mode]")) el.setAttribute("aria-pressed",el.dataset.cutMode===options.mode);
    $("cutFront").setAttribute("aria-pressed",options.front);
    $("cutStyle").setAttribute("aria-pressed",style);
    $("cutTools").hidden=style;
    $("cutEffects").hidden=!style;
    $("cutProof").textContent=proof?"Edit":"Preview";
    $("cutSizeText").value=$("cutSize").value;
    $("cutSize").disabled=busy || proof;
  }
  function draw() {
    if (closed) return;
    slide.hidden=!proof || style;
    view.hidden=!slide.hidden;
    if (proof || style) {
      composite(source,mask,options,view);
      if (!slide.hidden) {
        renderProof(slide,{...options,image:view});
        slide.style.setProperty("--ratio",slide.width/slide.height);
      }
      return;
    }
    visible.clearRect(0,0,w,h);
    visible.drawImage(mask,0,0);
    visible.globalCompositeOperation="source-in";
    visible.fillStyle="rgba(255,113,54,.51)";
    visible.fillRect(0,0,w,h);
    visible.globalCompositeOperation="destination-over";
    visible.drawImage(source,0,0,w,h);
    visible.globalCompositeOperation="source-over";
    if (options.mode==="break" && bounds) {
      const {x,y,width,height}=bounds;
      visible.save();
      const unit=w/Math.max(1,view.getBoundingClientRect().width);
      visible.beginPath();
      visible.rect(x*w,y*h,width*w,height*h);
      for (const poly of bounds.above) {
        visible.moveTo(poly[0][0]*w,poly[0][1]*h);
        for(const [a,b] of poly.slice(1)) visible.lineTo(a*w,b*h);
        visible.closePath();
      }
      visible.setLineDash([6*unit,4*unit]);
      visible.strokeStyle="#000b";
      visible.lineWidth=2.6*unit;
      visible.stroke();
      visible.strokeStyle="white";
      visible.lineWidth=1.3*unit;
      visible.stroke();
      visible.restore();
    }
  }
  function queueDraw() {
    if (!frame) frame=requestAnimationFrame(()=>{ frame=0;draw(); });
  }
  function capture() {
    const rgba=ctx.getImageData(0,0,w,h).data;
    const alpha=new Uint8Array(w*h);
    for(let i=0;i<alpha.length;i++) alpha[i]=rgba[i*4+3];
    return alpha;
  }
  function recall(alpha) {
    const img=ctx.createImageData(w,h);
    for(let i=0;i<alpha.length;i++) img.data[i*4+3]=alpha[i];
    ctx.putImageData(img,0,0);
    queueDraw();
  }
  function remember(data=capture()) {
    history.push(data);
    if (history.length>12) history.shift();
    future.length=0;
    controls();
  }
  function undo(from,to) {
    if (!from.length||busy) return;
    to.push(capture());
    recall(from.pop());
    controls();
  }
  async function detect(point) {
    if (busy || closed) return;
    busy=true;
    proof=style=false;
    controls();
    say("Selecting on this device… First use downloads the model.");
    try {
      let result,center=false;
      try { result=await segment(source,point); }
      catch (error) {
        if (point || error.message!=="empty" || closed) throw error;
        center=true;
        result=await segment(source,{x:.5,y:.5});
      }
      if (closed) return;
      remember();
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(result,0,0,w,h);
      result.width=result.height=1;
      brush="erase";
      say(center?"Selected the center subject. Use Pick to choose another.":"Orange is kept. Erase or restore, then apply.");
    } catch(e) {
      if (closed) return;
      brush="restore";
      say(e.message==="empty"?"No clear subject. Try Pick or paint with Restore.":"Selection unavailable. Paint with Restore or retry online.");
      if(e.message!=="empty") console.warn("Cutout model unavailable",e);
    } finally {
      busy=false;
      if (!closed) { controls(); queueDraw(); }
    }
  }
  function transform() {
    dx=limit(dx,-view.offsetWidth*(zoom-1)/2,view.offsetWidth*(zoom-1)/2);
    dy=limit(dy,-view.offsetHeight*(zoom-1)/2,view.offsetHeight*(zoom-1)/2);
    view.style.transform="translate("+dx+"px,"+dy+"px) scale("+zoom+")";
  }
  const point=e=>{
    const r=view.getBoundingClientRect();
    return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};
  };
  function measure() {
    const [a,b]=pointers.values(),r=stage.getBoundingClientRect();
    return {x:(a.x+b.x-r.left*2-r.width)/2,y:(a.y+b.y-r.top*2-r.height)/2,
      dist:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))};
  }
  function paint(e) {
    const p=point(e), last=activeStroke.point;
    const size=Number($("cutSize").value);
    ctx.globalCompositeOperation=brush==="erase"?"destination-out":"source-over";
    ctx.lineWidth=size*w/view.getBoundingClientRect().width;
    ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(last.x*w,last.y*h);ctx.lineTo(p.x*w+.01,p.y*h);ctx.stroke();
    ctx.globalCompositeOperation="source-over";
    activeStroke.point=p;
    const r=stage.getBoundingClientRect();
    $("brushRing").hidden=false;
    Object.assign($("brushRing").style,{left:e.clientX-r.left+"px",top:e.clientY-r.top+"px",width:size+"px",height:size+"px"});
    dirty=true;
    queueDraw();
  }
  stage.onpointerdown=e=>{
    if (busy || pointers.size>=2 || e.button!==0) return;
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (pointers.size===2) {
      if (activeStroke?.before && dirty) recall(activeStroke.before);
      activeStroke=null;
      $("brushRing").hidden=true;
      pinch={...measure(),zoom,dx,dy};
      return;
    }
    const p=point(e);
    if (proof||style||p.x<0||p.x>1||p.y<0||p.y>1) return;
    activeStroke={point:p,before:brush==="pick"?null:capture()};
    dirty=false;
    if (brush!=="pick") paint(e);
  };
  stage.onpointermove=e=>{
    if(!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch && pointers.size===2) {
      const m=measure();
      zoom=limit(pinch.zoom*m.dist/pinch.dist,1,7);
      dx=m.x-(pinch.x-pinch.dx)*zoom/pinch.zoom;
      dy=m.y-(pinch.y-pinch.dy)*zoom/pinch.zoom;
      transform();
      if (!style&&!proof) queueDraw();
    } else if (activeStroke && brush!=="pick") paint(e);
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{
    if(!pointers.delete(e.pointerId)) return;
    $("brushRing").hidden=true;
    if(activeStroke) {
      if (dirty) remember(activeStroke.before);
      else if(e.type==="pointerup" && brush==="pick") detect(activeStroke.point);
    }
    activeStroke=null;
    if (!pointers.size) pinch=null;
  };
  for(const button of buttons("[data-cut-mode]")) button.onclick=()=>{
    options.mode=button.dataset.cutMode;
    controls();queueDraw();
    say(options.mode==="break"?"Kept areas can cross the dashed frame. The photo stays inside.":"Only the selected subject will remain.");
  };
  for(const el of buttons("[data-brush]")) el.onclick=()=>{
    brush=el.dataset.brush;proof=style=false;controls();hint();queueDraw();
  };
  for(const key of ["stroke","color","shadow","soft"]) {
    const input=$("cut"+key[0].toUpperCase()+key.slice(1));
    input.value=options[key];
    input.oninput=()=>{options[key]=key==="color"?input.value:Number(input.value);queueDraw();};
  }
  $("cutSize").oninput=controls;
  $("cutFront").onclick=()=>{options.front=!options.front;controls();say(options.front?"Subject appears above all frames.":"Subject follows the photo’s layer order.");};
  $("cutUndo").onclick=()=>undo(history,future);
  $("cutRedo").onclick=()=>undo(future,history);
  $("cutFit").onclick=()=>{zoom=1;dx=dy=0;transform();queueDraw();};
  $("cutProof").onclick=()=>{proof=!proof;controls();hint();queueDraw();};
  $("cutStyle").onclick=()=>{style=!style;proof=false;controls();hint();queueDraw();};
  $("cutClear").onclick=()=>{remember();ctx.clearRect(0,0,w,h);brush="restore";proof=false;controls();hint();queueDraw();};
  $("cutAuto").onclick=()=>detect(null);
  $("cutCancel").onclick=()=>dialog.close();
  $("cutRemove").onclick=()=>{apply(null);dialog.close();};
  $("cutApply").onclick=async()=>{
    if(busy) return;
    if(!capture().some(a=>a>10)) {say("Tap Auto, pick a subject or paint with Restore first.");return;}
    busy=true;controls();say("Applying cutout…");
    try {
      const cut=await restoreCutout(source,{...options,mask:await png(mask)});
      if(closed) {URL.revokeObjectURL(cut.url);return;}
      apply(cut);
      dialog.close();
    } catch {busy=false;controls();say("Couldn’t apply this mask. Try a smaller photo.");}
  };
  dialog.onclose=()=>{
    closed=true;
    cancelAnimationFrame(frame);
    history.length=future.length=0;
    slide.remove();
    mask.width=view.width=slide.width=1;
    view.hidden=false;
    $("brushRing").hidden=true;
    for(const el of buttons("button,input")) {el.onclick=null;el.oninput=null;}
    stage.onpointerdown=stage.onpointermove=stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=null;
    dialog.onclose=null;
  };
  transform(); controls(); dialog.showModal(); draw();
  if(item.cut) hint();
  else say("Tap a subject or use Auto for people. Orange is kept.");
}
