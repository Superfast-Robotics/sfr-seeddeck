/* Three models, one on-device footprint. The deck's play/pause button owns the clock. */
(() => {
  const slide = document.querySelector('.model-paths');
  const canvas = slide?.querySelector('canvas');
  const context = canvas?.getContext('2d');
  if (!context) return;

  const deck = slide.closest('#deck');
  const width = 1472;
  const height = 406;
  const floor = 342;
  const models = [
    {x:232, lift:0, radius:28, spacing:2.8, light:0.09, tint:[157,168,193]},
    {x:736, lift:108, radius:73, spacing:6.8, light:0.47, tint:[156,173,225]},
    {x:1240, lift:196, radius:108, spacing:11.6, light:1, tint:[146,163,255]}
  ];
  const columns = slide.querySelector('.paths-columns');
  const sizeCounters = [...columns.querySelectorAll('article')].map(article => {
    const element = article.querySelector('[data-size-start]');
    return element && {element, start:Number(element.dataset.sizeStart)};
  });
  const layers = 9;
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]];
  const mix = (a,b,t) => a + (b-a)*t;
  const smooth = t => t*t*(3-2*t);
  const clamp = t => Math.max(0,Math.min(1,t));
  const color = (rgb,alpha) => 'rgba(' + rgb.join(',') + ',' + alpha + ')';
  let time = 0, last = null, frame = 0, ratio = 0;
  let previousDeploy;

  function shape(vertices, fill, stroke, lineWidth) {
    context.beginPath();
    vertices.forEach(([x,y],i) => i ? context.lineTo(x,y) : context.moveTo(x,y));
    context.closePath();
    if (fill) {context.fillStyle=fill;context.fill();}
    if (stroke) {context.strokeStyle=stroke;context.lineWidth=lineWidth;context.stroke();}
  }

  // Trails wind in toward the model as its layers fold together.
  function drawOrbits(model, packed, seconds, front) {
    const radius=mix(model.radius*1.23,52,packed);
    const centerY=floor-model.lift*(1-packed);
    const shades=[[129,146,255],[126,206,255],[201,187,255]];
    for (let track=0;track<shades.length;track++) {
      const tip=seconds*(1.85+.12*track)+track*2.14;
      const slope=(track-1)*.23;
      const point=angle=>{
        const x=radius*Math.cos(angle);
        return [model.x+x,centerY+radius*.31*Math.sin(angle)+slope*x+(track-1)*5];
      };
      const segments=24, length=1.85;
      for (let n=1;n<=segments;n++) {
        const angle=tip-length*(1-n/segments);
        if ((Math.sin(angle)>0)!==front) continue;
        const [x,y]=point(angle);
        const weight=(n/segments)**1.6;
        const strength=.48+.52*packed;
        context.beginPath();
        context.moveTo(...point(angle-length/segments));
        context.lineTo(x,y);
        context.strokeStyle=color(shades[track],weight*strength);
        context.lineWidth=1.1+1.5*weight;
        context.stroke();
        if (n!==segments) continue;
        const bloom=context.createRadialGradient(x,y,0,x,y,9);
        bloom.addColorStop(0,'#eff7ff');
        bloom.addColorStop(.22,color(shades[track],.97));
        bloom.addColorStop(1,color(shades[track],0));
        context.fillStyle=bloom;context.fillRect(x-9,y-9,18,18);
      }
    }
  }

  function drawPulse(model, phase) {
    const progress=(phase-.37)/.49;
    if (progress<0 || progress>1) return;
    for (const delay of [0,.19]) {
      const p=clamp((progress-delay)/(1-delay));
      if (p<=0 || p>=1) continue;
      const radius=36+148*(1-(1-p)**2);
      const alpha=Math.sin(Math.PI*p)**.6*(1-p);
      context.beginPath();
      context.ellipse(model.x,floor+10,radius,radius*.24,-.045,0,Math.PI*2);
      context.strokeStyle=color([146,185,255],alpha*.92);
      context.lineWidth=1.2+(1-p)*1.3;
      context.stroke();
    }
  }

  function drawStack(model, packed, angle, ghost=false) {
    const c=Math.cos(angle), s=Math.sin(angle);
    for (let layer=0;layer<layers;layer++) {
      const fraction=layer/(layers-1);
      const t=clamp(packed - .14*fraction*Math.sin(Math.PI*packed));
      const radius=mix(model.radius,28,t);
      const y=floor-model.lift*(1-t)-(layer-4)*mix(model.spacing,2.8,t);
      const project=(u,v) => [
        model.x+radius*(u*c-v*s),
        y+radius*.32*(u*s+v*c)
      ];
      const vertices=corners.map(([u,v])=>project(u,v));
      if (ghost && layer!==0 && layer!==4 && layer!==8) continue;
      if (ghost) {
        shape(vertices,null,color(model.tint,.22),1);
        continue;
      }
      const face=layer===layers-1;
      const charge=model.light**2*t**2;
      const fill=face ? model.tint.map((channel,index)=>Math.round(mix(channel*(.31+.18*t),[221,238,255][index],charge*.92))) : [22,28,49];
      shape(vertices,color(fill,.98),color(model.tint,face?.98:.48+.35*fraction),face?1.5:1.15);
      if (!face) continue;
      // Fine contacts on the upper plane give motion a visible orientation.
      for (let i=-3;i<=3;i++) {
        for (let j=-3;j<=3;j++) {
          const [x,py]=project(i/4,j/4);
          const gleam=.3+.48*(.5+.5*Math.sin(i*.8+j*.65+angle*2));
          context.fillStyle=color([221,231,255],gleam);
          context.fillRect(x-.85,py-.65,1.7,1.3);
        }
      }
    }
  }

  function drawModel(model, packed, angle, seconds, hasOrbits, ghost=false) {
    const centerY=floor-model.lift*(1-packed);
    const offset=mix(model.radius,28,packed)*.14;
    context.save();
    context.translate(model.x,centerY);
    context.rotate(-.18);
    // Project the orbit of the stack's center around its off-center spindle.
    context.translate(offset*Math.cos(angle),offset*.32*Math.sin(angle));
    context.translate(-model.x,-centerY);
    if (hasOrbits) drawOrbits(model,packed,seconds,false);
    drawStack(model,packed,angle,ghost);
    if (hasOrbits) drawOrbits(model,packed,seconds,true);
    context.restore();
  }

  function draw(seconds, still=false) {
    const dpi=still?2:Math.min(2,Math.max(1,window.devicePixelRatio||1));
    if (dpi!==ratio) {
      canvas.width=width*dpi; canvas.height=height*dpi;
      context.setTransform(dpi,0,0,dpi,0,0); ratio=dpi;
    }
    context.clearRect(0,0,width,height);
    const phase=(seconds/4.8)%1;
    // The captions settle on "Deploy tiny" when the last model reaches the on-device footprint.
    const deploy=still ? 0 : smooth(clamp((phase-.42)/.06)) * (1-smooth(clamp((phase-.75)/.06)));
    if (deploy!==previousDeploy) {
      columns.style.setProperty('--deploy',deploy.toFixed(3));
      previousDeploy=deploy;
    }
    models.forEach((model,i) => {
      // Hold the endpoints long enough to read the size before the next transition.
      const t=(i===0 || still) ? 1 :
        phase<.48 ? smooth(clamp((phase-.08)/.40)) : phase<.75 ? 1 : 1-smooth((phase-.75)/.25);
      const counter=sizeCounters[i];
      if (counter) {
        const value=String(Math.round(mix(counter.start,1,t)));
        if (counter.element.textContent!==value) counter.element.textContent=value;
      }
      const angle=still ? .58 : .57+seconds*(i===0?.64:.82)+i*.14;
      const glow=model.light*t*t*(.93+.07*Math.sin(4.1*seconds));
      if (still && i>0) drawModel(model,0,angle,seconds,false,true);
      context.save();
      context.translate(model.x,floor+8);context.scale(1,.38);
      const radius=67+108*model.light;
      const gradient=context.createRadialGradient(0,0,0,0,0,radius);
      gradient.addColorStop(0,color([183,198,255],glow*.87));
      gradient.addColorStop(.36,color([121,144,255],glow*.46));
      gradient.addColorStop(1,color([91,109,251],0));
      context.fillStyle=gradient;context.fillRect(-radius,-radius,radius*2,radius*2);
      context.restore();
      if (i===2) drawPulse(model,phase);
      drawModel(model,t,angle,seconds,i===2);
    });
  }

  function tick(now) {
    if (last!==null) time+=(Math.min(now-last,80))/1000;
    last=now;draw(time);frame=requestAnimationFrame(tick);
  }
  function sync() {
    const active=slide.classList.contains('is-active');
    const playing=active && !deck.classList.contains('motion-paused') && !document.hidden;
    if (!active) time=0;
    if (!playing) {
      cancelAnimationFrame(frame);frame=0;last=null;
    } else if (!frame) {
      draw(time);slide.classList.add('paths-live');frame=requestAnimationFrame(tick);
    }
  }
  const observer=new MutationObserver(sync);
  observer.observe(deck,{attributes:true,attributeFilter:['class']});
  observer.observe(slide,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);
  // The print poster records the start silhouettes as well as the packed endpoint.
  canvas.addEventListener('model-paths-poster',() => {cancelAnimationFrame(frame);frame=0;last=null;draw(2.8,true);});
  sync();
})();
