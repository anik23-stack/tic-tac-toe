const form=document.querySelector('#welcome-form')
const playerInput=document.querySelector('#player')
const soundToggle=document.querySelector('#sound-toggle')
const opponentInput=document.querySelector('#opponent')
const profile=readProfile()
playerInput.value=profile.x
opponentInput.value=profile.o
let soundMuted=profile.muted
let audioContext

document.querySelectorAll('.wish').forEach(wish=>addSparkles(wish,6))

function loadPhotos(){
 for(const frame of document.querySelectorAll('[data-photo]')){
  const image=new Image()
  image.alt=''
  image.onload=()=>frame.replaceChildren(image)
  image.src=frame.dataset.photo
 }
}

function playIntro(name){
 const cut=document.querySelector('#cut')
 const finale=cut.querySelector('.finale')
 const title=finale.querySelector('strong')
 const skip=cut.querySelector('#skip')
 const sideName=cut.querySelector('.wing strong')
 sideName.textContent=name
 title.textContent=name
 addSparkles(cut,32)
 addSparkles(finale,8)
 cut.hidden=false
 skip.focus({preventScroll:true})

 function fitName(){
  sideName.style.fontSize=''
  let sideSize=parseFloat(getComputedStyle(sideName).fontSize)
  const limit=matchMedia('(max-width:760px)').matches ? .18 : .48
  while(sideSize>16 && (sideName.scrollHeight>cut.clientHeight*limit || sideName.scrollWidth>sideName.clientWidth)){
   sideSize*=.9
   sideName.style.fontSize=sideSize+'px'
  }
  title.style.fontSize=''
  let size=parseFloat(getComputedStyle(title).fontSize)
  while(size>22 && (title.scrollWidth>title.clientWidth || finale.offsetHeight>cut.clientHeight*.77)){
   size*=.9
   title.style.fontSize=size+'px'
  }
 }
 fitName()
 window.addEventListener('resize',fitName)
 return new Promise(resolve=>{
  function finish(){
   window.removeEventListener('resize',fitName)
   clearTimeout(timer)
   resolve()
  }
  const timer=setTimeout(finish,12000)
  skip.onclick=finish
 })
}

function playTone(frequency,duration=.12){
 if(soundMuted||!window.AudioContext)return
 audioContext=audioContext||new AudioContext()
 if(audioContext.state==='suspended')audioContext.resume()
 const oscillator=audioContext.createOscillator()
 const gain=audioContext.createGain()
 const now=audioContext.currentTime
 oscillator.type='sine'
 oscillator.frequency.setValueAtTime(frequency,now)
 gain.gain.setValueAtTime(.0001,now)
 gain.gain.exponentialRampToValueAtTime(.055,now+.012)
 gain.gain.exponentialRampToValueAtTime(.0001,now+duration)
 oscillator.connect(gain)
 gain.connect(audioContext.destination)
 oscillator.start(now)
 oscillator.stop(now+duration+.01)
}

playerInput.addEventListener('focus',()=>playTone(523,.1),{once:true})
const codeInput=document.querySelector('#code')
const modeButtons=document.querySelectorAll('[data-mode]')
const tip=document.querySelector('#room-tip')
const problem=document.querySelector('#room-error')
const resume=document.querySelector('#resume-room')
const submitText=form.querySelector('.start-button span')
const minutes=document.querySelector('#minutes')
for(const [value,label] of Object.entries(matchSettings.times))minutes.add(new Option(label,value))
const settings=()=>({minutes:Number(minutes.value),symbol:form.elements.symbol.value})
let mode='local'
function setMode(value){
 if(form.inert)return
 mode=value
 for(const button of modeButtons)button.setAttribute('aria-pressed',String(button.dataset.mode===mode))
 document.querySelector('label[for=player]').textContent=mode==='local'?'Your name · X':'Your nickname'
 document.querySelector('label[for=opponent]').hidden=opponentInput.hidden=opponentInput.disabled=mode!=='local'
 document.querySelector('label[for=code]').hidden=codeInput.hidden=mode!=='join'
 codeInput.required=mode==='join'
 tip.hidden=mode!=='create'&&mode!=='join'
 tip.textContent=(mode==='create'&&settings().minutes?'The clock starts when your friend joins. ':'')+
  'Match chat connects automatically. Your opponent may see your IP address.'
 document.querySelector('#symbol-choice').hidden=mode!=='create'
 document.querySelector('#time-choice').hidden=mode!=='create'
 submitText.textContent={local:'Start playing',create:'Create room',join:'Join room'}[mode]
 opponentInput.setCustomValidity('')
 problem.hidden=true
}
minutes.onchange=()=>setMode(mode)
modeButtons.forEach(button=>button.onclick=()=>setMode(button.dataset.mode))
const invited=rooms.normalize(new URLSearchParams(location.search).get('join')||'')
if(rooms.valid(invited)){
 codeInput.value=invited
 setMode('join')
}
if(rooms.last()){
 resume.hidden=false
 resume.textContent='Resume room '+rooms.last()
 resume.onclick=()=>startOnline('sync',rooms.last())
}
async function startOnline(action,code){
 if(form.inert)return
 problem.hidden=true
 form.inert=true
 resume.disabled=true
 soundToggle.disabled=true
 submitText.textContent='Connecting…'
 const music=document.querySelector('#music')
 music.volume=.15
 if(!soundMuted&&action!=='sync')music.play().catch(()=>{})
 let session
 try{
  session=await rooms.enter(action,playerInput.value.trim(),code,settings())
 }catch(error){
  music.pause()
  form.inert=false
  resume.disabled=soundToggle.disabled=false
  setMode(mode)
  problem.textContent=error.message
  problem.hidden=false
  if(!rooms.last())resume.hidden=true
  if(location.hash.startsWith('#room='))history.replaceState(null,'',location.href.split('#')[0])
  return
 }
 const state=session.state
 saveProfile(state[state.side],opponentInput.value.trim(),soundMuted)
 const hash='#room='+state.code
 if(location.hash!==hash)history.pushState(null,'',hash)
 const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches && action!=='sync'
 await showGame(loadGameStyle(),state.X,state.O,false,animate,session)
}

form.addEventListener('submit',async event=>{
 const name=playerInput.value.trim()
 const opponent=mode==='local'?opponentInput.value.trim():''
 if(opponent && playerKey(name)===playerKey(opponent)){
  event.preventDefault()
  opponentInput.setCustomValidity('Please choose two different names.')
  opponentInput.reportValidity()
  return
 }
 if(!name){
  event.preventDefault()
  playerInput.setCustomValidity('Please enter your name.')
  playerInput.reportValidity()
  return
 }
 event.preventDefault()
 if(form.inert)return
 if(mode!=='local')return startOnline(mode,codeInput.value)
 saveProfile(name,opponent,soundMuted)
 form.inert=true
 soundToggle.disabled=true
 const music=document.querySelector('#music')
 music.volume=.35
 const playback=soundMuted?Promise.resolve():music.play().catch(()=>{})
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const ready=loadGameStyle()
 if(!reduced){
  if(!location.pathname.startsWith('/play/'))loadPhotos()
  await Promise.race([playback,wait(600)])
  await playIntro(name)
 }
 const destination=location.protocol==='file:'?'#game':'game.html?'+new URLSearchParams({player:name,opponent})
 history.pushState({name,opponent},'',destination)
 await showGame(ready,name,opponent,true,!reduced)
})

function loadGameStyle(){
 const styles=document.createElement('link')
 styles.rel='stylesheet'
 styles.href='style.css'
 styles.media='print'
 const ready=new Promise(resolve=>{styles.onload=styles.onerror=()=>resolve(styles)})
 document.head.append(styles)
 return ready
}

async function showGame(ready,name,opponent,fromWelcome,animate,session=null){
 const styles=await ready
 const cut=document.querySelector('#cut')
 cut.replaceChildren()
 const main=document.querySelector('main')
 main.className=''
 main.id='game'
 document.querySelectorAll('.snow,.wishes').forEach(element=>element.remove())
 styles.media='all'
 document.querySelector('#welcome-style').remove()
 document.title='Tic Tac Toe'
 document.querySelector('meta[name=theme-color]').content='#11132b'
 openGame(name,opponent,!soundMuted,fromWelcome,session)
 if(animate){
  await cut.animate([{opacity:1},{opacity:0}],{duration:480,fill:'forwards'}).finished
 }
 cut.remove()
 window.scrollTo(0,0)
 document.querySelector('section button').focus({preventScroll:true})
 if(animate)shower('confetti')
}

// A local file can change its hash, but cannot push a different file path.
window.addEventListener('popstate',()=>location.reload())
if(location.hash.startsWith('#room=')){
 startOnline('sync',location.hash.slice(6))
}else if(location.hash==='#game'){
 const state=history.state
 showGame(loadGameStyle(),state?.name??profile.x,state?.opponent??profile.o,false,false)
}
form.addEventListener('input',()=>{
 playerInput.setCustomValidity('')
 opponentInput.setCustomValidity('')
})
function showSound(){
 soundToggle.setAttribute('aria-pressed',String(soundMuted))
 soundToggle.setAttribute('aria-label',soundMuted?'Turn sound on':'Mute sound')
 soundToggle.querySelector('span').textContent=soundMuted?'Sound off':'Sound on'
}
showSound()
soundToggle.addEventListener('click',()=>{
 soundMuted=!soundMuted
 showSound()
 saveProfile(playerInput.value.trim(),opponentInput.value.trim(),soundMuted)
 if(!soundMuted)playTone(784,.14)
})
