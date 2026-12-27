// Public results are separate from device-only saves. Never upload historic local totals.
const leaderboardURL=location.pathname.startsWith('/play/')&&location.protocol!=='file:'?location.origin:'https://three-in-a-row-scores-zka683.divineridge8192.chatgpt.site'
const publicCache='three-in-a-row.public.v1'
const pendingPrefix='three-in-a-row.round.'
const pendingRounds=new Map()
try{
 for(const key of Object.keys(localStorage)){
  if(!key.startsWith(pendingPrefix))continue
  const round=readSave(key,null)
  if(round?.id)pendingRounds.set(round.id,round)
 }
}catch{} // The game still works in memory with browser storage disabled.

let activeSync=false,refreshAgain=false
let onScores=()=>{},onSync=()=>{}
async function syncLeaderboard(){
 if(activeSync){
  refreshAgain=true
  return
 }
 activeSync=true
 const url=leaderboardURL+'/scores'
 try{
  for(const [id,round] of pendingRounds){
   const response=await fetch(url,{
    method:'POST',body:JSON.stringify(round),keepalive:true,
    referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)
   })
   if(response.status!==400 && (!response.ok || !(await response.json()).saved))throw Error()
   pendingRounds.delete(id)
   try{localStorage.removeItem(pendingPrefix+id)}catch{}
   if(response.status===400){
    onSync('Invalid round · Score not published')
    return
   }
  }
  const response=await fetch(url,{cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)})
  if(!response.ok)throw Error()
  const scores=await response.json()
  if(!Array.isArray(scores))throw Error()
  save(publicCache,scores)
  onScores(scores)
  onSync('Live · All devices')
 }catch{
  onSync(pendingRounds.size?'Round pending · Retrying automatically':'Offline · Showing last known scores')
 }finally{
  activeSync=false
  if(refreshAgain){
   refreshAgain=false
   syncLeaderboard()
  }
 }
}

function newRoundId(){
 return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
}
function publishRound(x,o,moves){
 const id=newRoundId()
 const round={id,x,o,moves:[...moves]}
 pendingRounds.set(id,round)
 save(pendingPrefix+id,round)
 onSync('Saving round…')
 syncLeaderboard()
}

function watchLeaderboard(update,status){
 onScores=update
 onSync=status
 status('Connecting…')
 syncLeaderboard()
 setInterval(()=>{if(!document.hidden)syncLeaderboard()},10000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncLeaderboard()})
}
window.addEventListener('online',syncLeaderboard)
if(pendingRounds.size)syncLeaderboard()
