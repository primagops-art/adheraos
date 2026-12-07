const menu=document.querySelector('.menu');
const nav=document.querySelector('#nav');
function closeMenu(){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label',"Abrir menu")}
menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?"Fechar menu":"Abrir menu");nav.classList.toggle('open',open)});
nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){closeMenu();menu.focus()}});
const solutions=[{title:"AUTOMAÇÕES",description:"Agentes e fluxos cuidam de contatos, acompanhamentos, repasses e rotinas. O trabalho manual se torna automático e rastreável."},{title:"INTEGRAÇÕES",description:"Seus sistemas e ferramentas passam a conversar. Uma operação, uma fonte de informação."},{title:"SISTEMAS ERP",description:"Conexão e coordenação do seu ERP com o restante da operação, sem ilhas de dados."},{title:"ANÁLISE DE DADOS",description:"Indicadores executivos e análise contínua transformam informações espalhadas em decisões claras."},{title:"MELHORIA CONTÍNUA",description:"Propostas recorrentes de melhoria. A operação continua evoluindo, mês após mês."}];
const tabs=[...document.querySelectorAll('[data-tab]')];
function selectTab(index){const data=solutions[index];tabs.forEach((t,i)=>{t.setAttribute('aria-selected',String(i===index));t.tabIndex=i===index?0:-1});document.querySelector('#solution-panel').setAttribute('aria-labelledby','t'+index);document.querySelector('#solution-title').textContent=data.title;document.querySelector('#solution-description').textContent=data.description;updateSolutionFlow(index)}
tabs.forEach((t,i)=>{t.addEventListener('click',()=>selectTab(i));t.addEventListener('keydown',e=>{let next;if(e.key==='ArrowDown'||e.key==='ArrowRight')next=(i+1)%tabs.length;if(e.key==='ArrowUp'||e.key==='ArrowLeft')next=(i+tabs.length-1)%tabs.length;if(e.key==='Home')next=0;if(e.key==='End')next=tabs.length-1;if(next!==undefined){e.preventDefault();selectTab(next);tabs[next].focus()}})});

// Keep the hero light local to the hovered surface and its pointer position.
const glowTargets=document.querySelectorAll('.surface,.method .steps details,.tabs button,.section-index a,.primary,.secondary,.topbar nav a,.portal-link,.text-link,.footer-top>div>a,.gap-row,.briefing-choices button');
glowTargets.forEach(element=>{
 element.classList.add(element.matches('.gap-row,.method .steps details')?'reading-light':'hero-glow');
 let pendingFrame=0,latestX=50,latestY=60;
 element.addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse')return;
  const bounds=element.getBoundingClientRect();
  latestX=Math.max(0,Math.min(100,(event.clientX-bounds.left)/bounds.width*100));
  latestY=Math.max(0,Math.min(100,(event.clientY-bounds.top)/bounds.height*100));
  if(!pendingFrame)pendingFrame=requestAnimationFrame(()=>{
   element.style.setProperty('--glow-x',latestX+'%');
   element.style.setProperty('--glow-y',latestY+'%');
   pendingFrame=0;
  });
 });
 element.addEventListener('pointerleave',()=>{
  cancelAnimationFrame(pendingFrame);pendingFrame=0;
  element.style.removeProperty('--glow-x');element.style.removeProperty('--glow-y');
 });
 element.addEventListener('focusin',()=>{
  element.style.removeProperty('--glow-x');element.style.removeProperty('--glow-y');
 });
});

// Each solution exposes a concrete workflow rather than a decorative diagram.
const solutionFlows=[["Um novo contato comercial chega","O contexto é organizado","O acompanhamento ganha um responsável"],["A informação entra em uma ferramenta","Os dados acordados são sincronizados","O próximo sistema recebe o contexto"],["Um pedido é confirmado","O contexto do ERP chega à operação","A equipe responsável assume"],["Os sinais da operação chegam","Os indicadores acordados são consolidados","A gestão analisa a visão completa"],["Um gargalo recorrente aparece","Seu contexto é analisado","Uma melhoria é proposta"]];
function updateSolutionFlow(index){const flow=solutionFlows[index];['flow-input','flow-action','flow-output'].forEach((id,i)=>document.getElementById(id).textContent=flow[i])}
const operationExamples={
 sales:{category:"VENDAS EM CONTEXTO",title:"Um contato chega.\nO próximo passo fica claro.",summary:"Conecte uma solicitação às pessoas e informações necessárias para avançar.",signal:"Um possível cliente solicita uma proposta pelo seu site.",action:"O contato chega ao CRM com contexto e um responsável pela próxima ação.",result:"Origem do contato, responsável e histórico de acompanhamentos.",gapTitle:"Um contato chega.\nSeu contexto se perde.",gapSummary:"Uma solicitação pode virar mais uma mensagem quando informações e responsabilidades estão espalhadas.",gapAction:"A solicitação fica na caixa de entrada enquanto os mesmos dados são preenchidos em outro lugar.",gapResult:"A próxima ação depende de alguém encontrar e encaminhar a mensagem."},
 care:{category:"ATENDIMENTO EM CONTEXTO",title:"Uma pergunta chega.\nO contexto já está disponível.",summary:"Dê à solicitação do cliente um caminho claro até as informações e pessoas que podem resolvê-la.",signal:"Um cliente pede uma atualização sobre seu pedido.",action:"A solicitação é conectada às informações disponíveis do pedido e encaminhada à equipe responsável.",result:"Histórico da solicitação, responsável e próximo passo acordado.",gapTitle:"Uma pergunta simples.\nVários lugares para procurar.",gapSummary:"O cliente espera enquanto a equipe busca o mesmo contexto em ferramentas diferentes.",gapAction:"Alguém verifica mensagens, encontra o pedido e solicita uma atualização a outra equipe.",gapResult:"A situação e a responsabilidade ficam em conversas separadas."},
 operations:{category:"OPERAÇÕES EM CONTEXTO",title:"Um pedido é confirmado.\nO repasse mantém o contexto.",summary:"Leve as informações necessárias à próxima etapa para dentro do fluxo operacional.",signal:"Um pedido confirmado está pronto para entrar na operação.",action:"As informações acordadas do ERP chegam ao fluxo com a equipe responsável identificada.",result:"Repasses, responsáveis e exceções que precisam de atenção.",gapTitle:"Um pedido é confirmado.\nO repasse recomeça do zero.",gapSummary:"Etapas desconectadas fazem as equipes recriarem informações antes de avançar.",gapAction:"O pedido é copiado para outra ferramenta e a próxima equipe é avisada manualmente.",gapResult:"Um detalhe ausente pode passar despercebido entre a confirmação e a execução."},
 management:{category:"GESTÃO EM CONTEXTO",title:"Sinais se tornam contexto.\nO contexto apoia uma decisão.",summary:"Reúna os indicadores operacionais acordados em uma leitura recorrente do negócio.",signal:"A gestão precisa compreender a situação atual da operação.",action:"As informações disponíveis são consolidadas nos indicadores definidos para o projeto.",result:"Demandas acumuladas, tempos de repasse e exceções podem ser analisados em conjunto.",gapTitle:"Uma decisão é necessária.\nA visão está fragmentada.",gapSummary:"A informação existe, mas a gestão precisa reuni-la antes de iniciar a discussão.",gapAction:"As equipes preparam planilhas separadas e explicam sua própria visão.",gapResult:"Gasta-se tempo conciliando informações antes de decidir o que precisa de atenção."}
};
const operationDemo=document.querySelector('.operating-demo');
const areaButtons=[...document.querySelectorAll('[data-area]')];
const modeButtons=[...document.querySelectorAll('[data-mode-button]')];
const traceButton=document.querySelector('.trace-button');
const storyStages=[...document.querySelectorAll('.story-stage')];
const traceStatus=document.querySelector('.trace-status');
let selectedArea='sales',operationMode='connected',traceTimers=[];
function stopTrace(){traceTimers.forEach(clearTimeout);traceTimers=[];operationDemo.classList.remove('is-tracing');storyStages.forEach(stage=>stage.classList.remove('is-current'));traceButton.textContent="Acompanhar este exemplo";traceStatus.textContent=''}
function renderOperation(){
 stopTrace();const data=operationExamples[selectedArea],connected=operationMode==='connected';
 operationDemo.dataset.mode=operationMode;
 areaButtons.forEach(button=>{const active=button.dataset.area===selectedArea;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1});
 modeButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.modeButton===operationMode)));
 document.querySelector('#operation-story').setAttribute('aria-labelledby','area-'+selectedArea);
 document.querySelectorAll('[data-connection]').forEach(path=>path.classList.toggle('selected',path.dataset.connection===selectedArea));
 document.querySelector('#story-category').textContent=data.category;
 document.querySelector('#story-title').textContent=connected?data.title:data.gapTitle;
 document.querySelector('#story-summary').textContent=connected?data.summary:data.gapSummary;
 document.querySelector('#story-signal').textContent=data.signal;
 document.querySelector('#story-action').textContent=connected?data.action:data.gapAction;
 document.querySelector('#story-result').textContent=connected?data.result:data.gapResult;
 document.querySelector('#core-caption').textContent=connected?"Contexto compartilhado":"Informação isolada";
 document.querySelector('#map-caption').textContent=connected?"A próxima ação segue com seu contexto.":"Cada parte guarda um pedaço isolado da operação.";
 document.querySelectorAll('.story-stage small')[1].textContent=connected?"A conexão":"A falha";
 document.querySelectorAll('.story-stage small')[2].textContent=connected?"O que fica visível":"O que continua sem clareza";
}
areaButtons.forEach((button,index)=>{button.addEventListener('click',()=>{selectedArea=button.dataset.area;renderOperation();if(window.matchMedia('(max-width: 900px)').matches)document.querySelector('#operation-story').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'})});button.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight'||event.key==='ArrowDown')next=(index+1)%areaButtons.length;if(event.key==='ArrowLeft'||event.key==='ArrowUp')next=(index+areaButtons.length-1)%areaButtons.length;if(event.key==='Home')next=0;if(event.key==='End')next=areaButtons.length-1;if(next!==undefined){event.preventDefault();selectedArea=areaButtons[next].dataset.area;renderOperation();areaButtons[next].focus()}})});
modeButtons.forEach(button=>button.addEventListener('click',()=>{operationMode=button.dataset.modeButton;renderOperation()}));
traceButton.addEventListener('click',()=>{
 if(operationDemo.classList.contains('is-tracing')){stopTrace();return}
 stopTrace();operationDemo.classList.add('is-tracing');traceButton.textContent="Parar acompanhamento";
 const labels=operationMode==='connected'?["Lendo o sinal recebido.","Conectando a próxima ação ao seu contexto.","Tornando a visão da operação visível."]:["Um sinal chega a uma parte da empresa.","O contexto é transferido manualmente.","A visão compartilhada continua incompleta."];
 function highlight(index){storyStages.forEach((stage,i)=>stage.classList.toggle('is-current',i===index));traceStatus.textContent=labels[index]}
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){operationDemo.classList.remove('is-tracing');storyStages.forEach(stage=>stage.classList.add('is-current'));traceStatus.textContent=operationMode==='connected'?"Sinal, conexão e visibilidade formam um fluxo contínuo.":"O mesmo sinal não tem um contexto compartilhado contínuo.";traceButton.textContent="Acompanhar este exemplo";return}
 highlight(0);[1,2].forEach(index=>traceTimers.push(setTimeout(()=>highlight(index),index*1250)));
 traceTimers.push(setTimeout(()=>{operationDemo.classList.remove('is-tracing');traceButton.textContent="Acompanhar este exemplo";traceStatus.textContent=operationMode==='connected'?"Um sinal. Um próximo passo conectado. Uma operação mais clara.":"Informações desconectadas dificultam a identificação do próximo passo."},4100));
});
// Pause a running illustration when it is no longer visible to the visitor.
if('IntersectionObserver' in window){new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stopTrace()},{threshold:0}).observe(operationDemo)}
