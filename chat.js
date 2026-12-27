// Only exchange WebRTC setup information through the room service. Messages
// travel directly between the players and exist only in the current DOM.
function matchChat(panel,session){
 const mobile=matchMedia('(max-width:800px)')
 const bar=document.querySelector('#room-bar')
 const sidebar=document.querySelector('.sidebar')
 const toggle=bar.querySelector('#toggle-chat')
 const preview=bar.querySelector('#chat-preview')
 const close=panel.querySelector('#close-chat')
 const note=panel.querySelector('p')
 const form=panel.querySelector('form')
 const input=form.querySelector('input')
 const log=panel.querySelector('[role=log]')
 const send=form.querySelector('button')
 let round,peer,channel,timer,previewTimer
 let retries=0
 function clearPreview(){
  clearTimeout(previewTimer)
  preview.hidden=true
  preview.textContent=''
  toggle.classList.remove('unread')
 }
 // Float the preview above the invite controls. Keep the composer in view
 // when a phone keyboard reduces the visible part of the page.
 function positionChat(){
  if(!mobile.matches)return
  const view=window.visualViewport
  const top=view?.offsetTop||0
  const bottom=top+(view?.height||innerHeight)
  const anchor=bar.getBoundingClientRect().top
  if(!preview.hidden){
   preview.style.top=Math.max(top+8,Math.min(anchor-20,bottom-8)-preview.offsetHeight)+'px'
  }
  if(panel.classList.contains('expanded')){
   const y=Math.max(top+6,Math.min(anchor+46,bottom-panel.offsetHeight-8))
   panel.style.top=(y-anchor)+'px'
  }
 }
 window.addEventListener('scroll',positionChat,{passive:true})
 window.visualViewport?.addEventListener('resize',positionChat)
 window.visualViewport?.addEventListener('scroll',positionChat)
 function expand(open){
  toggle.setAttribute('aria-expanded',String(open))
  panel.classList.toggle('expanded',open)
  clearPreview()
  if(open){
   positionChat()
   log.scrollTop=log.scrollHeight
   input.focus({preventScroll:true})
  }else{
   panel.style.top=''
   input.blur()
  }
 }
 function layout(){
  expand(false)
  if(mobile.matches)bar.append(panel)
  else sidebar.querySelector('#leaderboard').before(panel)
  log.scrollTop=log.scrollHeight
 }
 layout()
 mobile.addEventListener('change',layout)
 toggle.onclick=()=>expand(!panel.classList.contains('expanded'))
 preview.onclick=()=>expand(true)
 close.onclick=()=>{expand(false);toggle.focus({preventScroll:true})}
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&panel.classList.contains('expanded'))close.click()
 })
 document.addEventListener('pointerdown',event=>{
  if(panel.classList.contains('expanded')&&!panel.contains(event.target)&&!toggle.contains(event.target))expand(false)
 })
 function message(name,text,incoming=false){
  if(typeof text!=='string'||!text.trim()||text.length>300)return
  const row=document.createElement('div')
  const author=document.createElement('b')
  author.textContent=name+'  '
  row.append(author,text)
  log.append(row)
  if(log.childElementCount>100)log.firstChild.remove()
  log.scrollTop=log.scrollHeight
  if(incoming&&mobile.matches&&!panel.classList.contains('expanded')){
   clearPreview()
   toggle.classList.add('unread')
   const excerpt=document.createElement('span')
   excerpt.append(author.cloneNode(true),text)
   preview.append(excerpt)
   preview.hidden=false
   positionChat()
   previewTimer=setTimeout(()=>{preview.hidden=true;preview.textContent=''},5000)
  }
 }
 function disconnect(){
  clearTimeout(timer)
  if(peer){
   if(!session.state.outcome&&session.state.id===round&&send.disabled){
    rooms.signal(session,round,null).catch(()=>{})
   }
   const old=peer
   peer=channel=null
   old.close()
  }
  send.disabled=true
 }
 function reconnect(){
  disconnect()
  if(!round)return
  note.textContent='Reconnecting…'
  timer=setTimeout(connect,Math.min(30000,1500*2**retries++))
 }
 function refresh(){
  const state=session.state
  const active=state.chat&&state.X&&state.O&&!state.welcoming&&!state.outcome
  if(active&&round===state.id)return
  disconnect()
  expand(false)
  panel.hidden=toggle.hidden=!active
  log.replaceChildren()
  input.value=''
  round=active?state.id:null
  retries=0
  if(round)connect()
 }
 window.addEventListener('pagehide',()=>{
  disconnect()
  round=null
  expand(false)
  input.value=''
  log.replaceChildren()
 })
 form.onsubmit=event=>{
  event.preventDefault()
  const text=input.value.trim()
  if(!text||channel?.readyState!=='open')return
  try{channel.send(text)}catch{reconnect();return}
  message('You',text)
  input.value=''
  input.focus({preventScroll:true})
 }
 async function connect(){
  if(!round||round!==session.state.id||session.state.outcome)return
  if(!window.RTCPeerConnection){
   note.textContent='WebRTC unavailable'
   input.disabled=true
   return
  }
  const {side,X,O,id}=session.state
  const offering=side==='X'
  note.textContent=retries?'Reconnecting…':'Connecting…'
  let pc
  try{
   const local=['localhost','127.0.0.1'].includes(location.hostname)
   pc=peer=new RTCPeerConnection({iceServers:local?[]:[{urls:'stun:stun.l.google.com:19302'}]})
   const signal={token:newRoundId(),reply:null,sdp:''}
   function listen(data){
    if(pc!==peer||channel||data.label!=='chat')return data.close()
    channel=data
    data.onopen=()=>{
     if(pc!==peer)return
     clearTimeout(timer)
     rooms.signal(session,id,null).catch(()=>{})
     note.textContent='This match only'
     retries=0
     send.disabled=false
    }
    data.onmessage=event=>{
     if(pc===peer)message(offering?O:X,event.data,true)
    }
    data.onclose=()=>{if(pc===peer)reconnect()}
   }
   pc.onconnectionstatechange=()=>{if(pc===peer&&pc.connectionState==='failed')reconnect()}
   async function describe(){
    await pc.setLocalDescription()
    // Send the complete description, including candidates, in one exchange.
    if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
     const limit=setTimeout(resolve,2500)
     pc.onicegatheringstatechange=()=>{
      if(pc.iceGatheringState==='complete'){clearTimeout(limit);resolve()}
     }
    })
    signal.sdp=pc.localDescription.sdp
   }
   const deadline=Date.now()+20000
   if(offering){
    listen(pc.createDataChannel('chat'))
    await describe()
   }else pc.ondatachannel=event=>listen(event.channel)
   async function exchange(){
    if(pc!==peer||channel?.readyState==='open')return
    if(Date.now()>deadline)return reconnect()
    try{
     const {peer:remote,closed}=await rooms.signal(session,id,signal)
     if(closed&&pc===peer)return disconnect()
     if(pc!==peer||channel?.readyState==='open')return
     if(remote?.sdp&&!pc.remoteDescription&&(!offering||remote.reply===signal.token)){
      await pc.setRemoteDescription({type:offering?'answer':'offer',sdp:remote.sdp})
      if(!offering){
       signal.reply=remote.token
       await describe()
      }
     }
     if(pc===peer&&channel?.readyState!=='open')timer=setTimeout(exchange,800)
    }catch{if(pc===peer)reconnect()}
   }
   exchange()
  }catch{if(!pc||pc===peer)reconnect()}
 }
 return refresh
}
