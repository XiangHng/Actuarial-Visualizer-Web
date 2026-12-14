(function(){
try{var R=document.documentElement,t=localStorage.getItem('dl-theme'),a=localStorage.getItem('dl-accent');if(t)R.dataset.theme=t;if(a)R.style.setProperty('--teal',a);}catch(e){}
var E=document.getElementById('splash'),red=matchMedia('(prefers-reduced-motion: reduce)').matches,T=red?900:2700,h='';
for(var k=0;k<16;k++){var y=45,d='M0 45';for(var x=10;x<=320;x+=10){y+=(Math.random()-.5)*14-.6*(k%3-1);y=Math.max(6,Math.min(84,y));d+=' L'+x+' '+y.toFixed(1);}h+='<path pathLength="1" d="'+d+'" style="animation-delay:'+(.5+k*.04).toFixed(2)+'s"/>';}
document.getElementById('spFan').innerHTML=h+'<path class="med" pathLength="1" d="M0 45 C80 40 160 30 320 18"/>';
var L=['Initializing Monte Carlo engine','Loading Gompertz–Makeham mortality','Seeding random number generator','Calibrating fat-tail (Student-t) sampler','Engine ready'].map(function(x){return window.t?window.t(x):x;}),lg=document.getElementById('spLog'),br=document.getElementById('spBar');
L.forEach(function(m,i){setTimeout(function(){lg.insertAdjacentHTML('beforeend','<div><b>✓</b>'+m+'</div>');br.style.width=((i+1)/L.length*100)+'%';},T*(i+.4)/(L.length+.3));});
var done=false;function end(){if(done)return;done=true;E.classList.add('out');setTimeout(function(){E.remove();window.__splashDone=true;window.dispatchEvent(new Event('splash-done'));},red?100:650);}
setTimeout(end,T);E.addEventListener('pointerdown',end);})();
