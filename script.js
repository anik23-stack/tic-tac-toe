// Keep sibling projects connected even when opened directly from disk.
function hubButton(){
 const template=document.createElement('template')
 template.innerHTML=`<a class="hub-link" href="https://anik23-stack.github.io/game-hub/"><svg viewBox="0 0 32 26" width="24" height="21" aria-hidden="true"><path fill="currentColor" d="M9 4h14q5 0 7 11l1 5q0 6-6 3l-5-5h-8l-5 5q-6 3-6-3l1-5Q4 4 9 4Z"/><path stroke="#151b38" stroke-width="2.4" stroke-linecap="round" d="M7 11h6m-3-3v6m11-1h.1m3.2-4h.1"/></svg>Back to Game Hub</a>`
 const link=template.content.firstElementChild
 if(location.protocol==='file:')link.href='../Game%20Hub/index.html'
 return link
}
document.querySelector('.welcome-card')?.append(hubButton())

// Keep a separate board for each pair of players and shared win totals.
const profileKey='three-in-a-row.profile.v1'
const gamesKey='three-in-a-row.games.v1'
const playerKey=name=>name.trim().normalize().toLowerCase()
function readSave(key,fallback){
 try{return JSON.parse(localStorage.getItem(key)) || fallback}
 catch{return fallback}
}
function save(key,value){
 try{
  localStorage.setItem(key,JSON.stringify(value))
  return true
 }catch{return false}
}
function readProfile(){
 return readSave(profileKey,{x:'',o:'',muted:false})
}
function saveProfile(x,o,muted){
 return save(profileKey,{x,o,muted})
}

function mark(player){
 const shape=player==='X'?'<path d="M26 26L74 74M74 26L26 74"/>':'<circle cx="50" cy="50" r="32"/>'
 return '<svg aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke-linecap="round"><g stroke="#141637" stroke-width="28">'+shape+'</g><g stroke="'+(player==='X'?'#ff8b84':'#77f3dc')+'" stroke-width="19">'+shape+'</g></svg>'
}
const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
function winningLine(moves){
 return lines.find(([a,b,c])=>moves[a] && moves[a]===moves[b] && moves[b]===moves[c])
}
function openGame(x,o,soundOn,fromWelcome=false,session=null){
 const root=document.querySelector('#game')
 const music=document.querySelector('#music')
 const normalVolume=.15
 const victorySeconds=4
 const fanfare=new Audio('victory.mp3')
 fanfare.volume=.5
 music.volume=normalVolume
 root.innerHTML=`
  <div class="sky" aria-hidden="true">
   <div class="snow"></div>
   <svg><use href="#bell"/></svg><svg><use href="#ring"/></svg>
   <svg><use href="#gift"/></svg><svg><use href="#bauble"/></svg>
  </div>
  <nav><a class="home" href="index.html"><span>←</span> Back to welcome</a>
   <button id="sound" type="button"></button>
  </nav>
  <h1>${mark('X')}<span class="shine">Tic Tac Toe</span>${mark('O')}</h1>
  <div class="panels">
   <div class="play panel">
    <div id="status" role="status"></div>
    <section aria-label="Tic tac toe board"></section>
    <button id="reset">↻ &nbsp; New Game</button>
   </div>
   <aside class="panel" id="leaderboard" aria-labelledby="rank-title">
    <svg class="trophy" viewBox="0 0 120 110" aria-hidden="true">
     <path d="M34 21H11q0 40 35 40m40-40h23q0 40-35 40" fill="none" stroke="url(#gold)" stroke-width="7" stroke-linejoin="round"/>
     <path d="M28 12h64q-2 51-27 57v12q1 6 15 9H40q14-3 15-9V69Q30 63 28 12Z" fill="url(#gold)"/>
     <rect x="23" y="8" width="74" height="8" rx="4" fill="#ffedab"/>
     <path fill="#b16326" d="M60 22l5 11 12 1-9 9 2 12-10-6-11 6 2-12-9-9 13-1Z"/>
     <rect x="33" y="89" width="54" height="10" rx="4" fill="url(#gold)"/>
    </svg>
    <h2 id="rank-title" class="shine">Leaderboard</h2>
    <div class="legend"><span>Rank</span><span>Player</span><span>Wins</span></div>
    <ol aria-live="polite"></ol>
    <p class="saved" role="status"></p>
    <a class="public-link" target="_blank" rel="noopener noreferrer" href="${leaderboardURL}">View public leaderboard</a>
   </aside>
  </div>
  <div class="victory" hidden aria-hidden="true"><div class="winner"></div><strong class="shine">You WON</strong></div>`
 root.querySelector('.home').after(hubButton())
 const board=root.querySelector('section')
 const status=root.querySelector('#status')
 const leaderboard=root.querySelector('aside')
 const results=leaderboard.querySelector('ol')
 const victory=root.querySelector('.victory')
 const sound=root.querySelector('#sound')
 const saved=root.querySelector('.saved')
 addSparkles(root.querySelector('.sky'),24)
 addSparkles(victory,22)
 victory.style.setProperty('--duration',victorySeconds+'s')
 const names={X:x||'Player X',O:o||'Guest'}
 const ids={X:x?'name:'+playerKey(x):'guest-x',O:o?'name:'+playerKey(o):'guest-o'}
 const match=JSON.stringify([playerKey(x),playerKey(o)])
 const data=readSave(gamesKey,{boards:{},scores:[]})
 let scores=readSave(publicCache,[])
 const freshBoard=()=>Array(9).fill('')
 let moves=session?freshBoard():data.boards[match]||freshBoard()
 let playOnline
 const complete=()=>Boolean(winningLine(moves)) || moves.every(Boolean)
 if(fromWelcome && complete())moves=freshBoard()
 const turn=()=>moves.filter(Boolean).length%2?'O':'X'
 let syncStatus='Connecting…',localSaved=true
 function updateStatus(){
  saved.textContent=syncStatus+(localSaved?'':' · Board not saved locally')
 }
 function persist(){
  if(session){
   saveProfile(session.state[session.state.side],readProfile().o,!soundOn)
   return
  }
  data.boards[match]=moves
  localSaved=save(gamesKey,data) && saveProfile(x,o,!soundOn)
  updateStatus()
 }

 let shown=''
 function showScores(winner){
  if(winner)scores.sort((a,b)=>b.wins-a.wins || a.name.localeCompare(b.name))
  const snapshot=JSON.stringify(scores)
  if(snapshot===shown)return
  shown=snapshot
  results.replaceChildren()
  scores.forEach(({name,wins,id},i)=>{
   const row=document.createElement('li')
   row.style.setProperty('--delay',Math.min(i,6)*65+'ms')
   for(const value of [i+1,name,wins]){
    const field=document.createElement('span')
    field.textContent=value
    row.append(field)
   }
   if(id===winner)row.className='scored'
   results.append(row)
  })
 }
 leaderboard.addEventListener('pointermove',event=>{
  const rect=leaderboard.getBoundingClientRect()
  leaderboard.style.setProperty('--x',event.clientX-rect.left+'px')
  leaderboard.style.setProperty('--y',event.clientY-rect.top+'px')
 })

 let audio
 function tone(hz,delay=0,length=.24){
  if(!soundOn || !window.AudioContext)return
  try{
   audio??=new AudioContext()
   if(audio.state==='suspended')audio.resume()
   const t=audio.currentTime+delay
   const osc=audio.createOscillator()
   const level=audio.createGain()
   osc.frequency.value=hz
   level.gain.setValueAtTime(.0001,t)
   level.gain.exponentialRampToValueAtTime(.085,t+.012)
   level.gain.exponentialRampToValueAtTime(.0001,t+length)
   osc.connect(level).connect(audio.destination)
   osc.start(t)
   osc.stop(t+length+.02)
  }catch{} // A device without audio can still play.
 }
 function updateSound(){
  sound.setAttribute('aria-pressed',String(soundOn))
  sound.textContent=soundOn?'♪ Sound on':'♪ Sound off'
 }
 sound.onclick=()=>{
  soundOn=!soundOn
  if(soundOn){
   music.play().catch(()=>{})
   tone(660)
  }else{
   music.pause()
   fanfare.pause()
   audio?.close()
   audio=null
  }
  updateSound()
  persist()
 }
 let hideVictory,volumeFrame
 function fadeMusic(target,ms){
  cancelAnimationFrame(volumeFrame)
  const from=music.volume
  const start=performance.now()
  function adjust(now){
   const progress=Math.max(0,Math.min(1,(now-start)/ms))
   music.volume=from+(target-from)*progress
   if(progress<1)volumeFrame=requestAnimationFrame(adjust)
  }
  volumeFrame=requestAnimationFrame(adjust)
 }
 function endVictory(){
  clearTimeout(hideVictory)
  victory.hidden=true
  fanfare.pause()
  fanfare.currentTime=0
  fadeMusic(normalVolume,600)
 }
 function celebrate(side){
  victory.querySelector('.winner').textContent=names[side]
  victory.querySelector('strong').textContent=session&&side!==session.state.side?'Wins!':'You WON'
  victory.hidden=false
  shower('snow',victorySeconds)
  if(soundOn){
   fadeMusic(.04,150)
   fanfare.play().catch(()=>fadeMusic(normalVolume,400))
  }
  hideVictory=setTimeout(endVictory,victorySeconds*1000)
 }

 const cells=Array.from({length:9},(_,i)=>{
  const cell=document.createElement('button')
  cell.onclick=()=>{
   if(complete()||moves[i])return
   if(session)return playOnline(i)
   if(soundOn && music.paused)music.play().catch(()=>{})
   const side=turn()
   moves[i]=side
   tone(side==='X'?523:392)
   if(winningLine(moves)){
    // Only a new move can earn a win. Rendering a saved board never scores.
    const entry=scores.find(item=>item.id===ids[side])
    if(entry)entry.wins++
    else scores.push({id:ids[side],name:names[side],wins:1})
    showScores(ids[side])
    celebrate(side)
   }else if(complete()){
    tone(330,.12)
    tone(294,.25)
   }
   persist()
   render()
   if(complete())publishRound(x,o,moves)
  }
  board.append(cell)
  return cell
 })
 function render(){
  const line=winningLine(moves)
  const state=session?.state
  const side=state?.outcome?.winner||(line?moves[line[0]]:turn())
  const done=complete()
  status.replaceChildren()
  if(state&&(!state.X||!state.O))status.textContent='Waiting for a friend to join…'
  else if(state?.welcoming)status.textContent=state.side===state.welcoming?'Starting round…':'Your friend is watching the welcome…'
  else if(state?.outcome&&!state.outcome.winner)status.textContent='Draw · '+state.outcome.reason
  else if(!line && done)status.textContent='It’s a draw!'
  else{
   status.innerHTML=mark(side)
   const label=document.createElement('span')
   if(state?.outcome)label.textContent=names[side]+' wins · '+state.outcome.reason
   else if(state&&side===state.side)label.textContent='Your turn'
   else label.textContent=names[side]+(line?' wins!':'’s turn')
   status.append(label)
  }
  cells.forEach((cell,i)=>{
   if(!moves[i])cell.replaceChildren()
   else if(cell.dataset.symbol!==moves[i])cell.innerHTML=mark(moves[i])
   cell.dataset.symbol=moves[i]
   cell.classList.toggle('win',Boolean(line?.includes(i)))
   cell.setAttribute('aria-label','Row '+(1+Math.floor(i/3))+', column '+(i%3+1)+', '+(moves[i]||'empty'))
   cell.setAttribute('aria-disabled',String(done||!!moves[i]))
  })
 }
 root.querySelector('#reset').onclick=()=>{
  endVictory()
  stopShower?.()
  moves=freshBoard()
  tone(440)
  persist()
  render()
 }
 updateSound()
 showScores()
 watchLeaderboard(latest=>{
  if(pendingRounds.size)return
  scores=latest
  showScores()
 },message=>{
  syncStatus=message
  updateStatus()
 })
 if(session){
  playOnline=startRoom(root,session,(state,before)=>{
   const swapped=before&&before.id!==state.id
   if(swapped){
    endVictory()
    stopShower?.()
    shower('confetti')
   }
   names.X=state.X
   names.O=state.O
   moves=matchSettings.board(state.moves)
   render()
   if(!before)return
   if((!before.X||!before.O||before.welcoming)&&state.X&&state.O&&!state.welcoming){
    tone(660)
    shower('confetti')
   }
   if(!swapped&&state.moves.length>before.moves.length)tone(turn()==='O'?523:392)
   if(!before.outcome&&state.outcome){
    if(state.outcome.winner)celebrate(state.outcome.winner)
    else tone(330)
    syncLeaderboard()
   }
  })
 }else{
  persist()
  render()
 }
}

if(document.querySelector('#game')){
 const query=new URLSearchParams(location.search)
 const last=readProfile()
 const first=query.get('player')?.trim().slice(0,32)??last.x
 const second=query.has('player')?(query.get('opponent')||'').trim().slice(0,32):last.o
 openGame(first,second,!last.muted)
}
