(() => {
 const root=document.querySelector('.intelligence-journey');
 if(!root||!window.gsap||!window.ScrollTrigger)return;
 gsap.registerPlugin(ScrollTrigger);
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const mobile=window.matchMedia('(max-width: 640px)');
 const space=root.querySelector('.journey-space'),visual=root.querySelector('.journey-visual');
 const cards=[...root.querySelectorAll('.signal-card')],core=root.querySelector('.journey-core');
 const network=root.querySelector('.journey-network'),paths=[...network.querySelectorAll('path')];
 const portal=root.querySelector('.journey-portal'),pulse=root.querySelector('.journey-pulse');
 const copies=[...root.querySelectorAll('.journey-copy')],chapters=[...root.querySelectorAll('[data-journey-chapter]')];
 const caption=root.querySelector('#journey-scene-caption');
 const captions=["Ferramentas diferentes. Partes isoladas do contexto.","Pessoas, sistemas e processos compartilham contexto.","Uma solicitação. Um responsável definido. Uma próxima ação conectada.","Uma visão compartilhada do progresso e da próxima melhoria."];
 let timeline,trigger,active=-1;
 // Keep the original heading semantics and text while revealing real words.
 function splitWords(element){
  if(element.dataset.wordsReady)return [...element.querySelectorAll('.reveal-word')];
  element.querySelectorAll('br').forEach(br=>br.after(document.createTextNode(' ')));
  const text=element.textContent;const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);const nodes=[];
  while(walker.nextNode())if(walker.currentNode.textContent.trim())nodes.push(walker.currentNode);
  let index=0;
  nodes.forEach(node=>{const fragment=document.createDocumentFragment();node.textContent.split(/(\s+)/).forEach(word=>{if(!word)return;if(/^\s+$/.test(word)){fragment.append(document.createTextNode(word));return}const shell=document.createElement('span');shell.className='reveal-word-shell';shell.setAttribute('aria-hidden','true');const span=document.createElement('span');span.className='reveal-word';span.style.setProperty('--word-index',index++);span.textContent=word;shell.append(span);fragment.append(shell)});node.replaceWith(fragment)});
  element.setAttribute('aria-label',text);element.dataset.wordsReady='true';return [...element.querySelectorAll('.reveal-word')];
 }
 copies.forEach(copy=>{splitWords(copy.querySelector('h3'));copy.querySelectorAll('p br').forEach(br=>br.after(document.createTextNode(' ')))});
 function setChapter(index,progress=index/3){
  if(index!==active){active=index;root.dataset.chapter=String(index);copies.forEach((copy,i)=>{copy.classList.toggle('is-active',i===index);copy.setAttribute('aria-hidden',String(i!==index))});chapters.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));caption.textContent=captions[index]}
  chapters.forEach((button,i)=>button.style.setProperty('--chapter-progress',Math.max(0,Math.min(1,progress*4-i))));
 }
 function position(x,y){return{x:()=>visual.clientWidth*x,y:()=>visual.clientHeight*y}}
 function buildScene(){
  if(trigger)trigger.kill();if(timeline)timeline.kill();
  root.classList.add('motion-ready');
  const isMobile=mobile.matches;
  const scatter=[[-.38,-.29,-13],[.4,-.19,11],[-.34,.23,9],[.35,.3,-9],[.02,-.39,-7],[.01,.38,7]];
  const organized=[[-.33,-.23,0],[.33,-.23,0],[-.33,.23,0],[.33,.23,0],[0,-.4,0],[0,.4,0]];
  const nodeScale=isMobile?.84:1;
  gsap.set(root.querySelector('.journey-floor'),{autoAlpha:1});
  gsap.set(cards,{xPercent:-50,yPercent:-50,scale:nodeScale,autoAlpha:.78,rotationX:0,rotationY:0});
  cards.forEach((card,i)=>gsap.set(card,{...position(scatter[i][0],scatter[i][1]),rotationZ:scatter[i][2],z:i%2?38:0,autoAlpha:isMobile&&i>3?0:.78}));
  gsap.set(space,{rotationX:isMobile?5:14,rotationY:isMobile?-8:-15,rotationZ:6});
  gsap.set(core,{xPercent:-50,yPercent:-50,x:0,y:0,scale:.7,autoAlpha:.18});
  gsap.set(network,{autoAlpha:0});gsap.set(paths,{strokeDashoffset:1,opacity:.65});
  gsap.set(portal,{xPercent:-50,yPercent:-50,x:0,y:0,scale:.66,rotationY:12,autoAlpha:0});
  gsap.set(pulse,{xPercent:-50,yPercent:-50,...position(-.3,-.23),autoAlpha:0,scale:.85});
  timeline=gsap.timeline({paused:true,onUpdate:()=>setChapter(Math.round(timeline.progress()*3),timeline.progress())});
  // Act one becomes act two: scattered records settle into an operating context.
  timeline.to(space,{rotationX:isMobile?0:7,rotationY:isMobile?0:-6,rotationZ:0,duration:1,ease:'power2.inOut'},0);
  cards.forEach((card,i)=>timeline.to(card,{...position(organized[i][0],organized[i][1]),rotationZ:0,z:0,autoAlpha:isMobile&&i>3?0:1,duration:1,ease:'power2.inOut'},0));
  timeline.to(core,{autoAlpha:1,scale:isMobile?.85:1,duration:.8,ease:'power2.inOut'},.15);
  timeline.to(network,{autoAlpha:.8,duration:.5},.35).to(paths,{strokeDashoffset:0,duration:.65,stagger:.025,ease:'none'},.35);
  // Act three isolates an actual handoff, rather than adding decorative activity.
  timeline.to(space,{rotationX:0,rotationY:0,rotationZ:0,duration:.7,ease:'power2.inOut'},1.1);
  cards.forEach((card,i)=>timeline.to(card,{autoAlpha:i===0||i===3?1:isMobile&&i>3?0:.14,scale:i===0||i===3?nodeScale:nodeScale*.92,duration:.65},1.12));
  timeline.to(paths,{opacity:(i)=>i===0||i===3?1:.12,duration:.6},1.15);
  timeline.to(cards[0],{boxShadow:'inset 0 1px rgba(220,197,244,.08),0 0 35px rgba(122,75,188,.17)',duration:.4},1.35);
  timeline.to(pulse,{autoAlpha:1,scale:1,duration:.2},1.3);
  timeline.to(pulse,{x:0,y:0,duration:.35,ease:'power1.inOut'},1.42);
  timeline.to(pulse,{...position(.29,.23),duration:.35,ease:'power1.inOut'},1.77);
  // Act four carries the same information into a coherent operational view.
  timeline.to(pulse,{autoAlpha:0,duration:.22},2.12);
  timeline.to(cards,{x:0,y:0,scale:nodeScale*.55,autoAlpha:0,stagger:.025,duration:.55,ease:'power2.inOut'},2.18);
  timeline.to(network,{autoAlpha:0,duration:.35},2.2);
  timeline.to(core,{autoAlpha:0,scale:.55,duration:.45},2.2);
  timeline.to(portal,{autoAlpha:1,scale:isMobile?.91:1,rotationY:0,duration:.65,ease:'power2.out'},2.35);
  timeline.to(root.querySelector('.journey-floor'),{autoAlpha:.25,duration:.6},2.4);
  timeline.duration(3);
  if(!reduced.matches){
   trigger=ScrollTrigger.create({trigger:root,start:'top top',end:'bottom bottom',animation:timeline,scrub:.65,invalidateOnRefresh:true,onRefresh:()=>setChapter(Math.round(timeline.progress()*3),timeline.progress())});
  }else{timeline.progress(Math.max(0,active)/3);setChapter(Math.max(0,active))}
  setChapter(Math.round(timeline.progress()*3),timeline.progress());
 }
 chapters.forEach((button,index)=>button.addEventListener('click',()=>{
  if(!timeline)return;
  if(reduced.matches||!trigger){timeline.progress(index/3);setChapter(index);return}
  const top=trigger.start+(trigger.end-trigger.start)*(index/3);
  window.scrollTo({top,behavior:'smooth'});
 }));
 buildScene();
 // Rebuild only on layout changes; scroll itself updates transform and opacity.
 let resizeTimer=0,lastWidth=window.innerWidth,lastHeight=window.innerHeight;
 window.addEventListener('resize',()=>{if(window.innerWidth===lastWidth&&Math.abs(window.innerHeight-lastHeight)<120)return;lastWidth=window.innerWidth;lastHeight=window.innerHeight;clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>buildScene(),180)});
 reduced.addEventListener('change',()=>{buildScene();ScrollTrigger.refresh()});
 // Reveal headings and supporting sections using the same restrained motion rhythm.
 const reveals=gsap.matchMedia();
 reveals.add('(prefers-reduced-motion: no-preference)',()=>{
  document.querySelectorAll('.hero h1,.section-heading h2,.statement-grid h2,.impact h2,.closing h2').forEach(heading=>{
   const words=splitWords(heading);gsap.fromTo(words,{yPercent:105,opacity:0},{yPercent:0,opacity:1,duration:.85,stagger:.035,ease:'power3.out',scrollTrigger:{trigger:heading,start:'top 92%',once:true}});
  });
  gsap.from('.hero .eyebrow,.hero .intro,.hero-actions',{y:16,opacity:0,duration:.8,stagger:.12,ease:'power2.out',delay:.15});
  ScrollTrigger.batch('.problem-grid article,.steps details,.metrics article',{start:'top 92%',once:true,onEnter:elements=>gsap.fromTo(elements,{y:30,opacity:0},{y:0,opacity:1,duration:.8,stagger:.08,ease:'power2.out',clearProps:'transform'})});
  return ()=>{};
 });
 const explore=document.querySelector('.explore-operation');
 if(explore)explore.addEventListener('toggle',()=>ScrollTrigger.refresh());
 if(document.fonts)document.fonts.ready.then(()=>ScrollTrigger.refresh());
 window.addEventListener('load',()=>ScrollTrigger.refresh(),{once:true});
})();
