import type {RefObject} from 'react'
import type {VisualMode} from './aura'

const TAU=Math.PI*2
const colors=[[255,162,91],[118,213,252],[192,150,255]]
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function hash(x:number,y:number){let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}
function noise(x:number,y:number){
 const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,u=a*a*(3-2*a),v=b*b*(3-2*b)
 return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)
}
// A local height field, shaded and projected back to front once per resize.
// Moving the cached landscape costs one texture-sized draw per frame.
function landscape(w:number,h:number){
 const layer=document.createElement('canvas');layer.width=w;layer.height=h
 const g=layer.getContext('2d')!,im=g.createImageData(w,h),p=im.data
 const ridge=(x:number,z:number)=>{
   const bend=noise(x*.016,z*.016)*11
   return 18*(1-Math.abs(2*noise(x*.034+bend*.08,z*.033)-1))**2+8*noise(x*.083,z*.08)+3*noise(x*.19,z*.18)+noise(x*.49,z*.47)
 }
 for(let x=0;x<w;x++){
   let top=h;const ray=(x/w-.5)*2.3
   for(let z=5;z<245&&top>0;z+=.18+z*.007){
     const xx=ray*z+21,hh=ridge(xx,z),height=Math.max(0,Math.floor(h*.50+(30-hh)*h*.93/z))
     if(height>=top)continue
     const normal=ridge(xx+.43,z)-hh,back=ridge(xx,z+.43)-hh
     const light=Math.min(1,Math.max(0,.31+normal*.48+back*.13))
     const haze=z/245, charcoal=7+light*39+haze*19
     for(let y=height;y<top;y++){
       const k=4*(y*w+x),grain=(hash(x,y)-.5)*7
       p[k]=charcoal+9*light+grain;p[k+1]=charcoal+4+haze*5+grain;p[k+2]=charcoal+10+haze*10+grain;p[k+3]=255
     }top=height
   }
 }
 g.putImageData(im,0,0);return layer
}
// Project rotating torus meridians into a pair of interlocking model fields.
function drawArena(g:CanvasRenderingContext2D,r:number,t:number){
 for(let side=-1;side<=1;side+=2){
   g.save()
   g.translate(side*r*.57,side*r*.12)
   g.rotate(side*(.57+.20*Math.sin(t*.63)))
   for(let ring=0;ring<76;ring++){
     const lon=ring*TAU/76+t*.33
     g.beginPath()
     for(let j=0;j<=40;j++){
       const lat=j*TAU/40, tube=r*.26, hoop=r*.76+tube*Math.cos(lat)
       const x=hoop*Math.cos(lon),z=hoop*Math.sin(lon),y=tube*Math.sin(lat)
       const projY=y*.66+z*.75
       if(j===0)g.moveTo(x,projY);else g.lineTo(x,projY)
     }
     g.strokeStyle='rgba('+(side<0?'158,232,255':'213,202,255')+','+(.24+.40*(1+Math.sin(lon))/2)+')'
     g.lineWidth=side<0?1.35:1;g.stroke()
   }
   g.restore()
 }
}

// A rotating stack of contour samples with one bright scanning cross-section.
function drawBenchmarks(g:CanvasRenderingContext2D,r:number,t:number){
 const scan=(1+Math.sin(t*1.15))/2
 g.save();g.rotate(-.24+.12*Math.sin(t*.4))
 for(let i=0;i<=70;i++){
   const u=i/70,y=(u-.5)*2.1*r
   const width=r*(.36+.32*Math.sin(u*Math.PI)+.22*Math.sin(u*8.4-t*.8))
   g.beginPath()
   for(let j=0;j<=80;j++){
     const a=j*TAU/80,twist=1+.17*Math.cos(3*a+u*7+t*.65)
     const xx=Math.cos(a)*width*twist,yy=y+Math.sin(a)*width*.27*twist
     if(j===0)g.moveTo(xx,yy);else g.lineTo(xx,yy)
   }
   const hot=Math.exp(-Math.pow((u-scan)*12,2))
   g.strokeStyle='rgba('+Math.round(157+91*hot)+','+Math.round(119+113*hot)+',255,'+(.34+.66*hot)+')'
   g.lineWidth=.95+hot*1.8;g.stroke()
 }
 g.restore()
}

export function drawObservatory(canvas:HTMLCanvasElement,host:HTMLElement,settings:RefObject<{chapter:number;paused:boolean}>,mode:VisualMode,reduced:boolean){
 const ctx=canvas.getContext('2d',{alpha:false})
 if(!ctx)return
 const g=ctx
 let w=0,h=0,terrain:HTMLCanvasElement,raf=0,last=0,t=0,chapter=0,px=0,py=0,dx=0,dy=0,drag=0,visible=true,scroll=0,lastKey='',wasPaused=false
 let down:number|null=null
 const stars=Array.from({length:140},(_,i)=>[hash(i,8),hash(i,17),hash(i,47)])
 function render(dt:number){
   const target=settings.current.chapter,still=settings.current.paused||reduced
   if(!still)t+=dt
   chapter=still?target:mix(chapter,target,1-Math.exp(-dt*4))
   px=mix(px,still?0:dx,.09);py=mix(py,still?0:dy,.09)
   const lo=Math.floor(chapter),hi=Math.min(2,lo+1),f=chapter-lo
   const rgb=colors[lo].map((n,i)=>Math.round(mix(n,colors[hi][i],f))).join(',')
   const small=w/h<.85,scale=Math.max(.6,1.16-.16*Math.min(1,t/2)),radius=Math.min(w*(small?.168:.127),h*.223)*scale
   const cx=w*(small?.65:.708)+px*w*.026+Math.sin(t*.29)*w*.012,cy=h*(small?.29:.365)+py*h*.022+scroll*h*.09+Math.sin(t*.54)*h*.012
   const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#060a12');sky.addColorStop(.47,'#202d40');sky.addColorStop(.65,'#586373');sky.addColorStop(1,'#10131b')
   g.fillStyle=sky;g.fillRect(0,0,w,h)
   const halo=g.createRadialGradient(cx,cy,radius*.55,cx,cy,radius*3.2);halo.addColorStop(0,'rgba('+rgb+',.70)');halo.addColorStop(.22,'rgba('+rgb+',.37)');halo.addColorStop(.56,'rgba('+rgb+',.08)');halo.addColorStop(1,'rgba('+rgb+',0)');g.fillStyle=halo;g.fillRect(0,0,w,h)
   for(const [x,y,z] of stars){g.fillStyle='rgba(227,237,255,'+(.12+.44*z)+')';g.fillRect((x*w+t*(z+1)*2+px*z*6)%w,y*h*.66,1+z,1)}
   const tilt=-.29+Math.sin(t*.38+chapter)*.15+py*.12,spin=t*.68+drag+chapter*1.6
   g.save();g.translate(cx,cy);g.rotate(tilt)
   function orbits(front:boolean){
     for(let j=0;j<32;j++){
       const spread=.99+j*.035, ry=radius*(.06+.2*(1+Math.sin(t*.44+j*.06+chapter))*.5)
       g.beginPath()
       for(let k=0;k<=80;k++){const a=(front?0:Math.PI)+Math.PI*k/80
         const ripple=1+.025*Math.sin(3*a+spin+j*.11)
         const x=Math.cos(a)*radius*spread*ripple,y=Math.sin(a)*ry*spread+Math.sin(a*2+spin+j*.12)*radius*.037
         if(k===0)g.moveTo(x,y);else g.lineTo(x,y)
       }
       g.strokeStyle='rgba('+rgb+','+(j%5===0?.60:.13)+')';g.lineWidth=j%5===0?1.35:.75;g.stroke()
     }
   }
   const eclipseWeight=Math.max(0,1-chapter), arenaWeight=1-Math.abs(1-chapter), scanWeight=Math.max(0,chapter-1)
   if(eclipseWeight>.002){
   g.globalAlpha=eclipseWeight
   orbits(false)
   const orb=g.createRadialGradient(-radius*.22,-radius*.25,radius*.06,0,0,radius)
   orb.addColorStop(0,'#101823');orb.addColorStop(.89,'#090e18');orb.addColorStop(.96,'#312c30');orb.addColorStop(1,'rgb('+rgb+')')
   g.beginPath();g.arc(0,0,radius,0,TAU);g.fillStyle=orb;g.shadowColor='rgba('+rgb+',.95)';g.shadowBlur=14;g.fill();g.shadowBlur=0
   for(let i=0;i<19;i++){const a=spin*.7+i*.34;g.beginPath();g.arc(0,0,radius*(1.008+.004*(i%3)),a,a+.055+i*.012);g.strokeStyle='rgba(255,231,203,'+(.16+.4*(1+Math.cos(a))/2)+')';g.lineWidth=1+(i%3)*.5;g.stroke()}
   orbits(true)
   for(let i=0;i<62;i++){const a=spin*(.35+hash(i,2)*.45)+i*2.39,dist=radius*(1.1+hash(i,6)*.95);if(Math.sin(a)<0&&Math.abs(Math.cos(a)*dist)<radius)continue
     const x=Math.cos(a)*dist,y=Math.sin(a)*dist*.19;g.beginPath();g.moveTo(x,y);g.lineTo(x-Math.sin(a)*4,y+Math.cos(a)*1.2);g.lineWidth=1+hash(i,3)*1.7;g.strokeStyle='rgba(255,230,196,'+(.38+.58*hash(i,5))+')';g.stroke()}
   }
   if(arenaWeight>.002){g.globalAlpha=arenaWeight;drawArena(g,radius,spin)}
   if(scanWeight>.002){g.globalAlpha=scanWeight;drawBenchmarks(g,radius,spin)}
   g.restore()
   const horizon=g.createLinearGradient(0,h*.44,0,h*.72);horizon.addColorStop(0,'rgba('+rgb+',0)');horizon.addColorStop(.47,'rgba('+rgb+',.21)');horizon.addColorStop(1,'rgba('+rgb+',0)');g.fillStyle=horizon;g.fillRect(0,h*.44,w,h*.28)
   const travel=still?0:Math.sin(t*.22)*.012
   g.drawImage(terrain,-w*.075+w*(travel+px*.018+chapter*.009),-h*.05+py*h*.012+scroll*h*.045,w*1.15,h*1.14)
   // Suspended motes travel at different depths above the terrain.
   for(const [x,y,z] of stars.slice(0,38)){const xx=(x*w+t*z*13)%w,yy=(.46+y*.51)*h+Math.sin(t*.45+x*18)*7;g.fillStyle='rgba('+rgb+','+(.12+z*.52)+')';g.fillRect(xx,yy,.8+z*1.4,.7+z)}
 }
 function tick(now:number){if(!visible||document.hidden)return
   const key=[w,h,settings.current.chapter,settings.current.paused].join('/'),still=settings.current.paused||reduced
   if((!still||key!==lastKey||!wasPaused)&&now-last>=(mode==='cinematic'?16:30)){render(Math.min(.10,(now-last)/1000));last=now;lastKey=key}
   wasPaused=still;if(!still)raf=requestAnimationFrame(tick)
 }
 function restart(){cancelAnimationFrame(raf);last=performance.now()-40;if(visible&&!document.hidden)raf=requestAnimationFrame(tick)}
 function resize(){w=Math.max(1,host.clientWidth);h=Math.max(1,host.clientHeight);const d=Math.min(devicePixelRatio,mode==='cinematic'?1.35:1);canvas.width=w*d;canvas.height=h*d;g.setTransform(d,0,0,d,0,0);terrain=landscape(Math.min(1450,Math.ceil(w*1.08)),Math.min(950,Math.ceil(h*1.08)));lastKey='';render(0);restart()}
 function move(e:PointerEvent){const r=host.getBoundingClientRect();dx=(e.clientX-r.left)/w*2-1;dy=(e.clientY-r.top)/h*2-1;if(down!==null){drag+=(e.clientX-down)*.012;down=e.clientX}}
 const press=(e:PointerEvent)=>{if(e.target===canvas){down=e.clientX;canvas.setPointerCapture(e.pointerId)}}
 const release=()=>{down=null};const leave=()=>{dx=dy=0};const onScroll=()=>{scroll=Math.max(0,Math.min(1,-host.getBoundingClientRect().top/h))}
 const ro=new ResizeObserver(resize);ro.observe(host)
 const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;restart()});io.observe(host)
 host.addEventListener('pointermove',move);canvas.addEventListener('pointerdown',press);canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);host.addEventListener('pointerleave',leave)
 host.addEventListener('scenechange',restart);window.addEventListener('scroll',onScroll,{passive:true});document.addEventListener('visibilitychange',restart);resize()
 return()=>{cancelAnimationFrame(raf);ro.disconnect();io.disconnect();host.removeEventListener('scenechange',restart);host.removeEventListener('pointermove',move);canvas.removeEventListener('pointerdown',press);canvas.removeEventListener('pointerup',release);canvas.removeEventListener('pointercancel',release);host.removeEventListener('pointerleave',leave);window.removeEventListener('scroll',onScroll);document.removeEventListener('visibilitychange',restart)}
}
