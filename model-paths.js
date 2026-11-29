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
    {x:1240, lift:174, radius:108, spacing:11.6, light:1, tint:[146,163,255]}
  ];
  const layers = 9;
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]];
  const mix = (a,b,t) => a + (b-a)*t;
  const smooth = t => t*t*(3-2*t);
  const clamp = t => Math.max(0,Math.min(1,t));
  const color = (rgb,alpha) => 'rgba(' + rgb.join(',') + ',' + alpha + ')';
  let time = 0, last = null, frame = 0, ratio = 0;

  function shape(vertices, fill, stroke, lineWidth) {
    context.beginPath();
    vertices.forEach(([x,y],i) => i ? context.lineTo(x,y) : context.moveTo(x,y));
    context.closePath();
    if (fill) {context.fillStyle=fill;context.fill();}
    if (stroke) {context.strokeStyle=stroke;context.lineWidth=lineWidth;context.stroke();}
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
      const fill=face ? model.tint.map(channel=>Math.round(channel*(.31+.18*t))) : [22,28,49];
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

  function draw(seconds, still=false) {
    const dpi=still?2:Math.min(2,Math.max(1,window.devicePixelRatio||1));
    if (dpi!==ratio) {
      canvas.width=width*dpi; canvas.height=height*dpi;
      context.setTransform(dpi,0,0,dpi,0,0); ratio=dpi;
    }
    context.clearRect(0,0,width,height);
    models.forEach((model,i) => {
      const phase=(seconds/4.8)%1;
      // Descend immediately, then lift and open in a continuous loop.
      const t=(i===0 || still) ? 1 :
        phase<.54 ? smooth(phase/.54) : phase<.62 ? 1 : 1-smooth((phase-.62)/.38);
      const angle=still ? .58 : .57+seconds*(i===0?.64:.82)+i*.14;
      const glow=model.light*t*t*(.93+.07*Math.sin(4.1*seconds));
      if (still && i>0) drawStack(model,0,angle,true);
      context.save();
      context.translate(model.x,floor+8);context.scale(1,.38);
      const radius=67+83*model.light;
      const gradient=context.createRadialGradient(0,0,0,0,0,radius);
      gradient.addColorStop(0,color([183,198,255],glow*.87));
      gradient.addColorStop(.36,color([121,144,255],glow*.46));
      gradient.addColorStop(1,color([91,109,251],0));
      context.fillStyle=gradient;context.fillRect(-radius,-radius,radius*2,radius*2);
      context.restore();
      drawStack(model,t,angle);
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
