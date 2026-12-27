const paths={
  play:'<path d="m7 4 13 8-13 8z" fill="currentColor"/>',
  games:'<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  book:'<path d="M12 6C9 4 6 3 2 4v15q5-1 10 2 5-3 10-2V4c-4-1-7 0-10 2Zm0 0v15"/>',
  stats:'<path d="M5 20V10m7 10V4m7 16v-7" stroke-width="3.1"/>',
  moon:'<path d="M20.9 13.4A9 9 0 0 1 10.6 3.1a9 9 0 1 0 10.3 10.3Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m8 8h2m-10 8v2M2 12h2M5 5l1.4 1.4M19 5l-1.4 1.4M5 19l1.4-1.4M19 19l-1.4-1.4"/>',
  volume:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5"/>',
  settings:'<circle cx="12" cy="12" r="3.4"/><path d="m10 2-.7 2.4-2.1 1.2L4.8 5l-2 3.5 1.8 1.8v3.4l-1.8 1.8 2 3.5 2.4-.6 2.1 1.2L10 22h4l.7-2.4 2.1-1.2 2.4.6 2-3.5-1.8-1.8v-3.4l1.8-1.8-2-3.5-2.4.6-2.1-1.2L14 2z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4m-8 8h3"/>',
  shuffle:'<path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-4m4-5c2-3 3-3 5-3h2m-3-3 3 3-3 3"/>',
  hash:'<path d="M10 3 6 21M18 3l-4 18M4 9h17M3 15h17"/>',
  close:'<path d="M6 6l12 12m0-12L6 18"/>',
  back:'<path d="m15 5-7 7 7 7"/>',
  redo:'<path d="M15 6l6 5-6 5m6-5H9a6 6 0 0 0-6 6v2"/>',
  undo:'<path d="M9 6l-6 5 6 5m-6-5h12a6 6 0 0 1 6 6v2"/>',
  notes:'<path d="M12 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6M18 3l3 3-10 10-4 1 1-4Z"/>',
  fork:'<path d="M12 21v-5Q12 12 6 10L6 6m6 10q0-4 6-6V6"/><circle cx="6" cy="4" r="2.2"/><circle cx="18" cy="4" r="2.2"/>',
  bulb:'<path d="M9 18c0-5-4-4-4-9a7 7 0 1 1 14 0c0 5-4 4-4 9ZM10 21h4"/>',
  star:'<path d="m12 2 3 6.4 7 1-5 5 1.2 7L12 18l-6.2 3.4 1.2-7-5-5 7-1Z"/>',
  ok:'<path d="m4 13 5 5L20 6"/>',
  more:'<path stroke-width="4" d="M5 12h.01M12 12h.01M19 12h.01"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2.2q-2 1-2 2.3M12 17h.01"/>',
  share:'<path d="M12 14V2m-4 4 4-4 4 4M7 10H4v11h16V10h-3"/>',
  timer:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trophy:'<path d="M6 3h12v5q0 8-6 8T6 8Zm6 13v5m-4 0h8M6 5H2q0 7 5 7m11-7h4q0 7-5 7"/>',
  cloud:'<path d="M16 19h1a5 5 0 0 0 0-10 6 6 0 0 0-12 1 4.5 4.5 0 0 0 1 9h1m2-3 2 2 4-5"/>'
}
export const $=s=>document.querySelector(s)
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export const icon=(s,size=20)=>`<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[s]}</svg>`
export const tool=(id,i,label,cls='')=>`<button class="tool ${cls}" data-act="${id}" aria-label="${label}" title="${label}">${icon(i,21)}</button>`
export const btn=(id,text,cls='',i='')=>`<button class="btn ${cls}" data-act="${id}">${i?icon(i,18):''}${text}</button>`
export const clock=sec=>[...(sec>=3600?[Math.floor(sec/3600)]:[]),Math.floor(sec/60)%60,Math.floor(sec)%60].map(n=>String(n).padStart(2,'0')).join(':')
export const logo=`<svg width="39" height="39" viewBox="0 0 40 40" aria-hidden="true"><path fill="currentColor" d="M1 30 17 2h7L8 30l3.5 6Z"/><path fill="#287e80" d="M26 3 40 29l-4 7H13l-3.5-6H30L22 16l3.5-6L35 27h.6L23 5z"/><path fill="currentColor" d="m12 28 8-14 8 14h-7l-1-2-1 2z"/></svg>`
let timer
export function toast(msg){
  const dialog=$('#modal')
  let box=$('#toast')
  if(dialog.open){
    box=dialog.querySelector('.inline-toast')
    if(!box){
      box=document.createElement('div')
      box.className='inline-toast'
      box.setAttribute('role','status')
      dialog.querySelector('.sheetHead').append(box)
    }
  }
  box.textContent=msg;box.classList.add('visible')
  clearTimeout(timer);if(box.id!=='toast')$('#toast').classList.remove('visible');timer=setTimeout(()=>box.classList.remove('visible'),2500)
}
export function show(title,body='',footer=''){
  const m=$('#modal')
  m.innerHTML=`<div class="sheet"><div class="sheetHead"><h2 id="sheetTitle">${esc(title)}</h2>${tool('close','close','关闭')}</div><div class="sheetBody">${body}</div>${footer?'<div class="sheetFoot">'+footer+'</div>':''}</div>`
  if(!m.open)m.showModal()
  m.scrollTop=0
}
export function explain(title,text,actions=''){
  show(title,'<div class="proof">'+esc(text)+'</div>',actions)
}
let sound
export function clickSound(ok=false){
  try{
    if(!sound)sound=new (window.AudioContext||window.webkitAudioContext)()
    if(sound.state==='suspended')sound.resume()
    const o=sound.createOscillator(),a=sound.createGain(), t=sound.currentTime
    o.frequency.value=ok?790:540;o.frequency.exponentialRampToValueAtTime(ok?1150:350,t+.035)
    a.gain.value=.028;a.gain.exponentialRampToValueAtTime(.00001,t+(ok?.35:.09))
    o.connect(a);a.connect(sound.destination);o.start(t);o.stop(t+.4)
  }catch{}
}
