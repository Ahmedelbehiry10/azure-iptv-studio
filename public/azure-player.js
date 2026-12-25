/* The ring of the play button in the workshop fills as the film goes: it needs to know how far the film is. */
const modal=document.getElementById('playerModal');
document.addEventListener('timeupdate',e=>{const v=e.target;if(v.id==='video'&&v.duration>0&&v.duration<1e6)modal.style.setProperty('--at',(v.currentTime/v.duration*100).toFixed(2)+'%');},true);
