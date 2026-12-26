document.body.insertAdjacentHTML('afterbegin', `  <svg class="symbols" aria-hidden="true" width="0" height="0" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="gold" x2="1" y2=".4">
        <stop stop-color="#d08432"/><stop offset=".32" stop-color="#fff4ae"/>
        <stop offset=".67" stop-color="#ffca56"/><stop offset="1" stop-color="#d7762d"/>
      </linearGradient>
      <radialGradient id="ruby" cx=".3" cy=".23" r=".82">
        <stop stop-color="#ffa79e"/><stop offset=".5" stop-color="#f74961"/><stop offset="1" stop-color="#902450"/>
      </radialGradient>
      <symbol id="spark" viewBox="0 0 100 100">
        <path fill="currentColor" d="M50 0C55 40 59 44 94 50 59 56 55 60 50 100 45 60 41 56 6 50 41 44 45 40 50 0"/>
      </symbol>
      <symbol id="bow" viewBox="0 0 100 100">
        <path fill="#b42e52" d="M50 17L27 43l14-3 5 8 4-25 7 25 4-8 13 3Z"/>
        <path fill="url(#ruby)" d="M50 16Q12-14 18 21q1 13 32 1 31 12 32-1 6-35-32-5Z"/>
        <circle fill="url(#gold)" cx="50" cy="19" r="8"/>
      </symbol>
      <symbol id="bell" viewBox="0 0 100 100">
        <circle cx="50" cy="81" r="12" fill="url(#gold)"/>
        <path fill="url(#gold)" d="M11 78C36 61 10 19 50 19S64 61 89 78Q50 90 11 78Z"/>
        <path fill="none" stroke="#a35730" stroke-width="3" d="M22 65Q50 73 78 65"/>
        <path fill="none" stroke="#fff2ba" stroke-linecap="round" stroke-width="4" d="M13 77Q50 86 87 77M34 55l2-11"/>
        <use href="#bow"/>
      </symbol>
      <symbol id="ring" viewBox="0 0 100 100">
        <circle cx="50" cy="54" r="36" stroke="url(#gold)" stroke-width="9" fill="none"/>
        <path stroke="#ffecab" stroke-width="2" d="M26 57l12 11M71 49l-12-11"/>
        <use href="#spark" x="30" y="34" width="40" height="40" color="#fff3b6"/>
        <use href="#bow"/>
      </symbol>
      <symbol id="bauble" viewBox="0 0 100 100">
        <circle cx="50" cy="12" r="9" fill="none" stroke="#ffdf89" stroke-width="4"/>
        <rect x="37" y="15" width="26" height="15" rx="4" fill="url(#gold)"/>
        <circle cx="50" cy="59" r="37" fill="url(#ruby)"/>
        <path fill="none" stroke="#ffe994" stroke-width="4" d="M14 54q36 14 72 0M16 69q34 13 68 0"/>
        <path stroke="#ffe5da" stroke-width="5" stroke-linecap="round" d="M28 44q2-5 9-8"/>
      </symbol>
      <symbol id="gift" viewBox="0 0 100 100">
        <rect x="16" y="37" width="68" height="55" rx="5" fill="#36b3af"/>
        <path fill="#167082" d="M16 48h68v15L16 55Z"/>
        <rect x="10" y="30" width="80" height="20" rx="4" fill="#87edce"/>
        <path fill="url(#gold)" d="M42 30h16v62H42Z"/>
        <use href="#bow" y="6"/>
      </symbol>
      <symbol id="flake" viewBox="0 0 100 100">
        <g fill="none" stroke="#b5fff4" stroke-width="5" stroke-linecap="round">
          <path id="arm" d="M50 5v90M38 15l12 12 12-12M38 85l12-12 12 12"/>
          <use href="#arm" transform="rotate(60 50 50)"/><use href="#arm" transform="rotate(120 50 50)"/>
        </g>
      </symbol>
    </defs>
  </svg>
`)

function addSparkles(container,count){
 for(let i=0;i<count;i++){
  const star=document.createElement('span')
  star.className='glint'
  star.setAttribute('aria-hidden','true')
  star.textContent='✦'
  // Keep the middle clear for the greetings, pictures and name.
  const offset=2+Math.random()*7
  star.style[i%2 ? 'right' : 'left']=offset+'%'
  const row=Math.floor(i/2)
  star.style.top=(4+(row+Math.random()*.6)*84/Math.ceil(count/2))+'%'
  star.style.fontSize='min('+(10+Math.random()*17)+'px, 5vw)'
  star.style.animationDelay=(-Math.random()*2)+'s'
  container.append(star)
 }
}
// One short-lived, non-interactive layer for either celebration.
let stopShower
function shower(kind,duration=4.3){
 stopShower?.()
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const snow=kind==='snow'
 const canvas=document.createElement('canvas')
 canvas.className='shower'
 canvas.setAttribute('aria-hidden','true')
 document.body.append(canvas)
 const ctx=canvas.getContext('2d')
 const colors=['#ff728d','#ffdb66','#71ffdf','#be94ff','#fff8cd','#92ceff']
 const flakes=Array.from({length:Math.min(250,Math.round(innerWidth*.2+(snow?110:45)))},(_,i)=>({
  x:Math.random(), offset:snow ? Math.random()*6-3 : Math.random()*1.1,
  speed:(snow ? .21 : .35)+Math.random()*.19, size:3+Math.random()*6,
  phase:Math.random()*6.28, color:colors[i%colors.length]
 }))
 const start=performance.now()
 let frame
 stopShower=()=>{
  cancelAnimationFrame(frame)
  canvas.remove()
  stopShower=null
 }
 function draw(now){
  const t=(now-start)/1000
  if(t>duration){stopShower();return}
  const ratio=Math.min(devicePixelRatio,2)
  if(canvas.width!==Math.round(innerWidth*ratio)||canvas.height!==Math.round(innerHeight*ratio)){
   canvas.width=Math.round(innerWidth*ratio)
   canvas.height=Math.round(innerHeight*ratio)
   ctx.setTransform(ratio,0,0,ratio,0,0)
  }
  ctx.clearRect(0,0,innerWidth,innerHeight)
  ctx.globalAlpha=Math.min(1,(duration-t)*1.6)
  for(const f of flakes){
   const position=(t-f.offset)*f.speed
   const y=(snow ? (position+2)%1 : position)*innerHeight
   if(y < -20 || y>innerHeight+20)continue
   const phase=f.phase+t*2
   ctx.save()
   ctx.translate(innerWidth*f.x+Math.sin(phase)*32,y)
   ctx.rotate(f.phase+t*(snow ? .8 : 4))
   ctx.fillStyle=snow?'#fff':f.color
   if(snow){
    if(f.size>7){
     ctx.font='20px serif'
     ctx.fillText('❄',-10,6)
    }else{
     ctx.beginPath()
     ctx.arc(0,0,f.size*.48,0,Math.PI*2)
     ctx.fill()
    }
   }else{
    ctx.scale(Math.cos(phase*3),1)
    ctx.fillRect(-f.size/2,-f.size,f.size,2*f.size)
   }
   ctx.restore()
  }
  frame=requestAnimationFrame(draw)
 }
 frame=requestAnimationFrame(draw)
}
