// The move list stores zero-based squares in play order, with X always first.
const matchSettings=(()=>{
 const times={0:'No time limit',1:'1 min · Bullet',3:'3 min · Blitz',5:'5 min · Bullet',10:'10 min · Rapid',15:'15 min · Rapid',30:'30 min · Rapid'}
 const turn=count=>count%2?'O':'X'
 function board(moves){
  const squares=Array(9).fill('')
  moves.forEach((i,n)=>squares[i]=turn(n))
  return squares
 }
 function clock(minutes,since){
  return minutes?{X:minutes*60000,O:minutes*60000,since}:null
 }
 function remaining(clock,side,now){
  const elapsed=clock.since===null?0:Math.max(0,now-clock.since)
  return Math.max(0,clock[side]-elapsed)
 }
 return {times,turn,board,clock,remaining}
})()
