// The invitation carries only the code. The private seat key stays in this browser.
const rooms=(()=>{
 const base=leaderboardURL
 const seatKey=code=>'three-in-a-row.room.'+code
 const latest='three-in-a-row.last-room'
 const normalize=code=>code.trim().toUpperCase().replace(/[ -]/g,'')
 const valid=code=>/^[A-Z2-9]{6}$/.test(code)
 const get=key=>{
  try{return localStorage.getItem(key)}catch{return null}
 }
 class RoomError extends Error{
  constructor(message,status){super(message);this.status=status}
 }
 async function request(payload){
  try{
   const start=Date.now()
   const response=await fetch(base+'/rooms',{
    method:'POST',referrerPolicy:'no-referrer',cache:'no-store',
    body:JSON.stringify(payload),signal:AbortSignal.timeout(10000)
   })
   const result=await response.json()
   if(!response.ok)throw new RoomError(result.error||'Room unavailable.',response.status)
   if(result.now)result.offset=result.now-(start+Date.now())/2
   return result
  }catch(error){
   if(error instanceof RoomError)throw error
   throw new RoomError('Connection unavailable. Check your internet and try again.',0)
  }
 }
 function remember(code,key){
  try{
   localStorage.setItem(seatKey(code),key)
   localStorage.setItem(latest,code)
   return true
  }catch{return false}
 }
 async function enter(action,name,rawCode='',settings={}){
  const code=normalize(rawCode)
  if(action!=='create'&&!valid(code))throw new RoomError('Enter the six-character room code.',400)
  const key=action==='create'?newRoundId():get(seatKey(code))||newRoundId()
  if(action==='join'&&!get(seatKey(code))){
   try{localStorage.setItem(seatKey(code),key)}catch{}
  }
  try{
   const state=await request({action,name,code,key,intro:action==='join',...(action==='create'?settings:{})})
   return {state,key,remembered:remember(state.code,key)}
  }catch(e){
   if([403,404].includes(e.status)&&get(latest)===code){
    try{localStorage.removeItem(latest)}catch{}
   }
   throw e
  }
 }
 function connect(session,apply,report){
  let timer,polling=false,sending=false,stopped=false,failures=0
  const code=session.state.code
  function later(delay){
   clearTimeout(timer)
   if(!stopped)timer=setTimeout(()=>exchange('sync'),delay)
  }
  async function exchange(action,move){
   const reading=action==='sync'
   if(stopped||sending||(reading&&polling))return
   if(reading&&document.hidden){later(5000);return}
   if(reading)polling=true
   else sending=true
   const before=session.state
   if(!reading)report('Sending…',true)
   try{
    // Polling starts only after the welcome has finished or been skipped.
    const ready=reading&&before.welcoming===before.side
    const next=await request({action,move,code,key:session.key,id:before.id,revision:before.revision,ready})
    if(stopped)return
    failures=0
    if(!next.unchanged && next.revision>session.state.revision){
     session.state=next
     apply(next,before)
    }
    if(next.unchanged&&next.offset!==undefined)session.state.offset=next.offset
    if(!reading||!sending)report('',false)
   }catch(e){
    if([403,404].includes(e.status)){
     stopped=true
     report('Room unavailable or expired. Return to welcome.',true)
    }else if(!reading&&e.status===409){
     report(e.message,true)
    }else{
     failures++
     report('Reconnecting…',true)
    }
   }finally{
    if(reading)polling=false
    else sending=false
    later(failures?Math.min(12000,1500*failures):reading?(session.state.outcome?1500:850):400)
   }
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)later(0)})
  window.addEventListener('online',()=>later(0))
  window.addEventListener('pagehide',()=>{stopped=true;clearTimeout(timer)})
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
  later(300)
  return exchange
 }
 function signal(session,id,signal){
  return request({action:'signal',code:session.state.code,key:session.key,id,signal})
 }
 const invite=code=>(location.protocol==='file:'?'https://anik23-stack.github.io/tic-tac-toe/':new URL('.',location.href).href)+'?join='+code
 return {enter,connect,normalize,valid,last:()=>get(latest),invite,signal}
})()
