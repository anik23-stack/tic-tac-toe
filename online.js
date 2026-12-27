// Room play is server-authoritative. This controller never submits local wins.
function startRoom(root,session,onPosition){
 const play=root.querySelector('.play')
 const reset=root.querySelector('#reset')
 const sidebar=document.createElement('div')
 sidebar.className='sidebar'
 const leaderboard=root.querySelector('#leaderboard')
 leaderboard.before(sidebar)
 sidebar.append(leaderboard)
 root.classList.add('online')
 play.insertAdjacentHTML('afterbegin',`
    <div id="room-bar">
     <div class="invite-controls">
      <button id="copy-code" class="minor" title="Copy room code"></button>
      <button id="invite" class="minor" aria-label="Copy invite link"><span>Copy</span> invite link</button>
      <button id="show-qr" class="minor" aria-label="Show room QR code" title="Show room QR code" aria-haspopup="dialog">
       <svg viewBox="0 0 20 20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM11 12h3v3h4v4M11 18h3M17 12h2"/></svg>
       <span>QR code</span>
      </button>
      <button id="toggle-chat" class="minor" aria-label="Messages" aria-expanded="false" aria-controls="chat" hidden>
       <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="M7 18 3 21V8a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4ZM8 9h8m-8 4h5"/></svg>
       <span>Chat</span>
      </button>
     </div>
     <button id="chat-preview" aria-label="Read new message" hidden></button>
     <div id="connection" role="status"></div>
     <div id="proposal" hidden><span></span><button id="accept">Accept</button><button id="decline">Decline</button></div>
    </div>
    <div class="players">
     <div data-side="X"><b></b><span></span><strong></strong></div>
     <div data-side="O"><b></b><span></span><strong></strong></div>
    </div>`)
 reset.insertAdjacentHTML('beforebegin',`
    <div class="options">
     <button class="minor" id="draw">Offer draw</button>
     <button class="minor" id="resign">Resign</button>
    </div>`)
 leaderboard.insertAdjacentHTML('beforebegin',`
    <div class="panel" id="chat" hidden>
     <div class="chat-heading">
      <h2>Match chat</h2>
      <p role="status"></p>
      <button id="close-chat" aria-label="Close messages">×</button>
     </div>
     <div role="log" tabindex="0" aria-label="Match messages"></div>
     <form autocomplete="off">
      <input aria-label="Message" placeholder="Message…" maxlength="300" autocomplete="off" required>
      <button type="submit">Send</button>
     </form>
    </div>
`)
 root.insertAdjacentHTML('beforeend',`
  <dialog id="qr-dialog" aria-labelledby="qr-title">
   <h3 id="qr-title">Scan to join</h3>
   <img alt="QR code for this Tic Tac Toe room">
   <p>Scan with your phone camera or enter room code <b></b>.</p>
   <form method="dialog"><button class="minor">Close</button></form>
  </dialog>
  <dialog id="resignation" aria-labelledby="resign-title">
   <h3 id="resign-title">Resign this round?</h3>
   <form method="dialog">
    <button class="minor">Cancel</button>
    <button class="minor" id="confirm-resign">Resign</button>
   </form>
  </dialog>`)
 const get=id=>root.querySelector('#'+id)
 const draw=get('draw'),resign=get('resign'),proposal=get('proposal')
 const connection=get('connection')
 const refreshChat=matchChat(get('chat'),session)
 const seats={X:root.querySelector('[data-side=X]'),O:root.querySelector('[data-side=O]')}
 for(const side of ['X','O'])seats[side].querySelector('b').innerHTML=mark(side)
 let blocked=false,connectionMessage='',copyMessage='',copyTimer
 const code=session.state.code
 const copy=root.querySelector('#copy-code')
 copy.textContent=code+' ⧉'
 const copyValue=async(value,label)=>{
  try{
   await navigator.clipboard.writeText(value)
   copyMessage=label+' copied'
   controls()
   clearTimeout(copyTimer)
   copyTimer=setTimeout(()=>{copyMessage='';controls()},2000)
  }catch{window.prompt('Copy '+label.toLowerCase(),value)}
 }
 copy.onclick=()=>copyValue(code,'Room code')
 const invitation=rooms.invite(code)
 root.querySelector('#invite').onclick=()=>copyValue(invitation,'Invitation')
 const qrDialog=root.querySelector('#qr-dialog')
 root.querySelector('#show-qr').onclick=()=>{
  const image=qrDialog.querySelector('img')
  if(!image.hasAttribute('src')){
   const qr=qrcode(0,'M')
   qr.addData(invitation)
   qr.make()
   image.src=qr.createDataURL(8,32)
   qrDialog.querySelector('b').textContent=code
  }
  qrDialog.showModal()
 }
 qrDialog.onclick=event=>{if(event.target===qrDialog)qrDialog.close()}
 function clocks(){
  const {clock,moves,offset}=session.state
  if(!clock)return
  const now=Date.now()+(offset||0)
  for(const side of ['X','O']){
   const running=clock.since!==null&&matchSettings.turn(moves.length)===side
   const ms=running?matchSettings.remaining(clock,side,now):clock[side]
   const seconds=Math.ceil(ms/1000)
   const time=seats[side].querySelector('strong')
   const label=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
   if(time.textContent!==label)time.textContent=label
   time.classList.toggle('urgent',ms<=30000)
  }
 }
 function canPlay(){
  const {side,X,O,outcome,moves}=session.state
  return Boolean(!blocked&&!session.state.welcoming&&X&&O&&!outcome&&side===matchSettings.turn(moves.length))
 }
 function controls(){
  const state=session.state
  const {side,X,O,minutes,offer,outcome,rematch}=state
  const waiting=!X||!O||!!state.welcoming
  const pending=outcome?rematch:offer
  const incoming=pending&&pending!==side
  const identity='You play '+side+' · '+matchSettings.times[minutes]
  connection.textContent=copyMessage||connectionMessage||(session.remembered?identity:'Keep this tab open to retain your seat.')
  connection.classList.toggle('warning',blocked)
  proposal.hidden=!incoming
  proposal.querySelector('span').textContent=outcome?'Rematch?':'Draw offered'
  get('accept').disabled=get('decline').disabled=blocked
  draw.hidden=resign.hidden=waiting||!!outcome
  draw.textContent=offer===side?'Cancel draw offer':'Offer draw'
  draw.disabled=blocked||!!incoming
  resign.disabled=blocked
  reset.hidden=!outcome
  reset.disabled=blocked||!!incoming
  reset.textContent=rematch===side?'Cancel request':'Rematch'
  for(const symbol of ['X','O']){
   const seat=seats[symbol]
   seat.querySelector('span').textContent=state[symbol]||'Waiting…'
   seat.title=state[symbol]||'Seat open'
   seat.classList.toggle('current',!waiting&&!outcome&&symbol===matchSettings.turn(state.moves.length))
  }
  for(const [i,cell] of root.querySelectorAll('section button').entries()){
   cell.setAttribute('aria-disabled',String(!canPlay()||state.moves.includes(i)))
  }
 }
 function apply(state,before){
  if(state.X&&state.O&&(!before?.X||!before?.O))get('qr-dialog').close()
  if(state.outcome||state.id!==before?.id)get('resignation').close()
  refreshChat()
  onPosition(state,before)
  clocks()
  controls()
 }
 const send=rooms.connect(session,apply,(message,lock)=>{
  blocked=lock
  connectionMessage=message
  controls()
 })
 draw.onclick=()=>send(session.state.offer?'decline':'offer')
 resign.onclick=()=>get('resignation').showModal()
 get('confirm-resign').onclick=()=>send('resign')
 get('accept').onclick=()=>send(session.state.outcome?'rematch':'accept')
 get('decline').onclick=()=>send(session.state.outcome?'reject':'decline')
 reset.onclick=()=>send('rematch')
 apply(session.state)
 if(session.state.clock)setInterval(clocks,200)
 return square=>{
  if(canPlay()&&!session.state.moves.includes(square))send('move',square)
 }
}
