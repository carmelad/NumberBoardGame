// Local research demonstration. Run from the repository root with Node.js.
// This file belongs in demos/, not in the public game's navigation.
'use strict';
const http = require('node:http');
const Engine = require('../engine/connectFour');
const createMCTSCore = require('../agents/mctsCore');
const seededRandom = require('../engine/random');
const Core = createMCTSCore(Engine);
const HOST = '127.0.0.1';
const PORT = 8001;
const roles = ['human', 'ai'];
let state, agents, config, history;
function reset(input = {}) {
  const budget = Number(input.budget ?? 100);
  const seed = Number(input.seed ?? 3000);
  const allowed = ['person', 'mcts', 'mctsReuse'];
  const human = input.human ?? 'mcts';
  const ai = input.ai ?? 'mctsReuse';
  if (![100, 500, 1000].includes(budget) || !Number.isSafeInteger(seed) || seed < 0 || seed > 4294967293 || !allowed.includes(human) || !allowed.includes(ai)) throw new Error('Invalid demo settings.');
  config = { budget, seed, human, ai };
  state = Engine.createState(); history = [];
  agents = Object.fromEntries(roles.map((role, i) => [role, config[role] === 'person' ? null : Core.createAgent({iterations: budget, exploration: Math.SQRT2, maxRolloutSteps: 100, random: seededRandom(seed + i + 1), reuse: config[role] === 'mctsReuse'})]));
}
function snapshot() {
  return {state, config, history, legal: Engine.getLegalActions(state).map(a => a.col), winner: Engine.isTerminal(state) ? Engine.getWinner(state) : null};
}
function advance(input) {
  if (Engine.isTerminal(state)) throw new Error('Match finished. Reset to play again.');
  const role = state.currentPlayer;
  const agent = agents[role];
  let result;
  if (agent) {
    if (input.col !== undefined) throw new Error('Use Step for an AI turn.');
    result = agent.chooseMove(state);
  } else {
    if (!Number.isInteger(input.col)) throw new Error('Choose an available column.');
    result = {action:{type:'drop', col:input.col}};
  }
  if (!result.action) throw new Error('No action returned.');
  const next = Engine.applyAction(state, result.action);
  const start = performance.now();
  for (const a of Object.values(agents)) if (a) a.observeState(next);
  const observationMs = performance.now() - start;
  state = next;
  history.push({turn:history.length+1, role, agent:config[role], col:result.action.col, elapsedMs:result.elapsedMs ?? null, simulations:result.simulations ?? null, nodesCreated:result.nodesCreated ?? null, retainedNodes:result.retainedNodes ?? null, retainedVisits:result.retainedVisits ?? null, totalRootVisits:result.totalRootVisits ?? null, reusedTree:result.reusedTree ?? false, observationMs});
}
reset();
const page = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connect Four Search Lab</title>
<style>
*{box-sizing:border-box} [hidden]{display:none!important} body{margin:0;background:#f5f3ec;color:#17382f;font:15px/1.55 system-ui,sans-serif} main{max-width:1040px;margin:auto;padding:28px 20px} h1{font-size:clamp(30px,5vw,48px);letter-spacing:-.04em;margin:6px 0}h2,h3{margin:0 0 10px}p{color:#59675f;margin:6px 0 16px}.eyebrow{font-size:12px;letter-spacing:.14em;font-weight:700;color:#146c50}.panel,.mode{background:white;border:1px solid #d9dfd5;border-radius:14px;padding:18px;margin-bottom:14px}.modes,.layout,.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.mode{text-align:left;min-height:125px}.mode strong{display:block;font-size:20px;margin-bottom:8px}.mode:hover{border-color:#146c50;background:#f4f8f0}button,select,input{font:inherit;color:inherit;border:1px solid #ccd6ca;border-radius:8px;background:white;padding:9px 12px}button{cursor:pointer;font-weight:650}button:disabled{opacity:.45;cursor:default}button.primary{background:#146c50;color:white;border-color:#146c50}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #146c50;outline-offset:3px}.controls{display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin:12px 0}label{display:grid;gap:5px;font-size:13px;font-weight:650}.swatches{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.swatch{width:34px;height:34px;border-radius:50%;padding:0;background:var(--swatch);color:white;border:2px solid white}.swatch[aria-pressed=true]{outline:2px solid var(--swatch);outline-offset:2px}.board{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px;background:#263b45;padding:10px;border-radius:12px}.cell{aspect-ratio:1;border-radius:50%;background:#e9eeeb;display:grid;place-items:center;min-width:0;border:0;padding:0}.piece{width:100%;height:100%;border-radius:50%;background:var(--piece);opacity:.57}.piece.recent,.piece.winner{opacity:1}.piece.winner{box-shadow:inset 0 0 0 3px #ffffff80}.columns{display:grid;grid-template-columns:repeat(7,1fr);gap:7px;margin-bottom:7px}.columns button{padding:7px 0}.legend{display:flex;gap:12px;flex-wrap:wrap;font-size:13px}.dot{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:5px;background:var(--piece)}.move-card{border-left:4px solid var(--piece);background:#f4f6f2;border-radius:8px;padding:10px}.status{font-weight:750;font-size:17px;margin:12px 0}.metrics{display:grid;grid-template-columns:1fr 1fr;gap:8px}.metric{background:#f4f6f2;padding:10px;border-radius:8px}.metric small{display:block;color:#59675f}.metric strong{font-size:20px}.log{max-height:240px;overflow:auto}table{width:100%;border-collapse:collapse;font-size:13px}td,th{text-align:left;padding:6px;border-bottom:1px solid #e5e9e3}details summary{cursor:pointer;font-weight:700}#error{color:#a12b32}footer{font-size:12px;color:#59675f} @media(max-width:720px){.layout,.modes,.two{grid-template-columns:1fr}main{padding:16px}.board{gap:4px;padding:7px}}
</style></head>
<body><main>
<p class="eyebrow">NUMBER BOARD GAME · SUPPLEMENTARY RESEARCH</p><h1>Connect Four Search Lab</h1><p>Four in a row. Two AI strategies. Discover how computers think ahead.</p>
<section id="home"><div class="panel"><h2>Choose your experience</h2><p>Drop a piece into a column. Connect four of your own pieces horizontally, vertically, or diagonally before your opponent does.</p></div><div class="modes">
<button class="mode" data-mode="practice"><strong>Learn &amp; practice</strong>Three guided puzzles teach horizontal, vertical and diagonal wins.</button>
<button class="mode" data-mode="challenge"><strong>Challenge the computer</strong>Choose an AI opponent and play at your own pace. The computer responds automatically.</button>
<button class="mode" data-mode="friend"><strong>Play with a friend</strong>Take turns on the same device. No AI involved.</button>
<button class="mode" data-mode="lab"><strong>AI research lab</strong>Watch two search algorithms compete, step through moves and compare their decision statistics.</button></div></section>
<section id="setup" class="panel" hidden><h2 id="setup-title"></h2><p id="setup-copy"></p><div class="two"><div><strong id="color-one-label">Player 1 color</strong><div class="swatches" id="colors-one"></div></div><div><strong id="color-two-label">Player 2 color</strong><div class="swatches" id="colors-two"></div></div></div><div class="controls" id="opponent-controls"><label id="first-control">First player<select id="human"><option value="mcts">Explorer — Standard MCTS</option><option value="mctsReuse">Memory Strategist — Tree Reuse</option><option value="person">Human</option></select></label><label id="second-control">Opponent<select id="ai"><option value="mcts">Explorer — Standard MCTS</option><option value="mctsReuse">Memory Strategist — Tree Reuse</option><option value="person">Human</option></select></label></div><div id="strategy-help"><p><strong>Explorer:</strong> Simulates possible future games and starts a new search each turn.</p><p><strong>Memory Strategist:</strong> Uses the same search, but keeps useful information from previous turns when possible. It does not learn a permanent model.</p></div><details id="advanced"><summary>Advanced research settings</summary><div class="controls"><label>New simulations per decision<select id="budget"><option>100</option><option>500</option><option>1000</option></select></label><label>Random seed<input id="seed" type="number" min="0" max="4294967293" value="3000"></label></div><p>More simulations allow more exploration but can take longer. A seed makes random choices reproducible.</p></details><div class="controls"><button id="start" class="primary">Start game</button><button id="setup-back">Back to menu</button></div></section>
<section id="practice" class="panel" hidden><h2 id="practice-title"></h2><p id="practice-copy"></p><div style="max-width:440px;margin:auto"><div id="practice-columns" class="columns"></div><div id="practice-board" class="board"></div></div><p id="practice-status" class="status" role="status"></p><div class="controls"><button id="practice-retry">Try again</button><button id="practice-next" class="primary" disabled>Next example</button><button id="practice-back">Back to menu</button></div></section>
<section id="game" hidden><div class="controls"><button id="menu">Back to menu</button><button id="restart">Restart match</button><button id="help">Rules</button></div><p id="rules" hidden>Choose a column with an open space. Pieces fall to the lowest available slot. Four connected pieces win; a full board without a winner is a draw. Softer pieces show earlier moves, and the strongest colors mark each player's latest move.</p><div class="layout"><section class="panel"><div class="legend" id="legend"></div><div id="status" class="status" role="status"></div><div id="columns" class="columns"></div><div id="board" class="board"></div><div class="two" style="margin-top:12px" id="last-moves"></div><div class="controls" id="lab-controls"><button id="step" class="primary">Step AI</button><button id="play">Auto play</button><button id="pause">Pause</button></div></section><section><details id="research" class="panel"><summary>Live search statistics</summary><p id="last">No AI decision yet.</p><div id="metrics" class="metrics"></div><p style="margin-top:12px;font-size:13px">New simulations are searches executed this turn. Retained visits are earlier search statistics preserved by tree reuse. Effective root visits combine both.</p></details><details id="history" class="panel"><summary>Move history</summary><div class="log"><table><thead><tr><th>Turn</th><th>Player</th><th>Column</th><th>Retained visits</th></tr></thead><tbody id="log"></tbody></table></div></details></section></div></section><p id="error" role="alert"></p><footer>Local research demonstration. Uses the original Connect Four engine and generalized MCTS core. No benchmark data is changed.</footer></main>
<script>
'use strict';
const $=id=>document.getElementById(id);
const palette={Emerald:'#146c50',Purple:'#9333ea',Blue:'#2563eb',Rose:'#be185d',Amber:'#b45309',Teal:'#0d9488'};
const roles=['human','ai'];
const labels={person:'Human',mcts:'Explorer (MCTS)',mctsReuse:'Memory Strategist (Tree Reuse)'};
let colors=['Emerald','Purple'];
try{const saved=JSON.parse(localStorage.getItem('c4.colors.v2'));if(Array.isArray(saved)&&saved.length===2&&saved.every(c=>Object.hasOwn(palette,c))&&saved[0]!==saved[1])colors=saved;}catch{}
let mode=null,data=null,busy=false,auto=false,timer=null,screen='home';
function show(name){screen=name;for(const id of ['home','setup','practice','game'])$(id).hidden=id!==name; $('error').textContent='';}
function color(role){return palette[colors[roles.indexOf(role)]];}
function swatches(){for(let i=0;i<2;i++){const el=$(i?'colors-two':'colors-one');el.replaceChildren();for(const [name,hex] of Object.entries(palette)){const b=document.createElement('button');b.className='swatch';b.style.setProperty('--swatch',hex);b.textContent=colors[i]===name?'✓':'';b.title=name;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(colors[i]===name));b.disabled=colors[1-i]===name;b.onclick=()=>{colors[i]=name;try{localStorage.setItem('c4.colors.v2',JSON.stringify(colors))}catch{}swatches()};el.append(b)}}}
function openMode(m){mode=m;if(m==='practice'){lesson=0;show('practice');practiceReset();return;}show('setup');$('setup-title').textContent={challenge:'Challenge the computer',friend:'Play with a friend',lab:'AI research lab'}[m];$('setup-copy').textContent={challenge:'You move first. The computer automatically responds after each valid move.',friend:'Choose different colors and take turns dropping pieces.',lab:'Choose two AI strategies. Step through their decisions or let them play automatically.'}[m];$('color-one-label').textContent=m==='challenge'?'Your color':'First player color';$('color-two-label').textContent=m==='challenge'?'Opponent color':'Second player color';$('opponent-controls').hidden=m==='friend';$('first-control').hidden=m!=='lab';$('strategy-help').hidden=m==='friend';$('advanced').hidden=m==='friend';$('advanced').open=m==='lab';$('human').value=m==='lab'?'mcts':'person';$('ai').value=m==='friend'?'person':'mctsReuse';for(const id of ['human','ai'])for(const option of $(id).options)option.hidden=option.value==='person';swatches();}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>openMode(b.dataset.mode);
$('setup-back').onclick=()=>show('home');
async function request(path,body){const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw Error(result.error||'Request failed');return result;}
function name(role){if(mode==='challenge')return role==='human'?'You':labels[data.config.ai];if(mode==='friend')return role==='human'?'Player 1':'Player 2';return (role==='human'?'First: ':'Second: ')+labels[data.config[role]];}
function winning(board,role){const found=new Set();if(!roles.includes(role))return found;for(let r=0;r<6;r++)for(let c=0;c<7;c++)for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){const cells=Array.from({length:4},(_,i)=>[r+i*dr,c+i*dc]);if(cells.every(([y,x])=>board[y]?.[x]===role))cells.forEach(([y,x])=>found.add(y+','+x));}return found;}
function latestPositions(history){const heights=Array(7).fill(0),last={};for(const d of history){last[d.role]=[5-heights[d.col],d.col];heights[d.col]++;}return last;}
function drawBoard(id,board,last={},wins=new Set(),click=null){const root=$(id);root.replaceChildren();board.forEach((row,r)=>row.forEach((v,c)=>{const el=document.createElement(click?'button':'div');el.className='cell';el.setAttribute('aria-label','Row '+(r+1)+', column '+(c+1)+': '+(roles.includes(v)?colors[roles.indexOf(v)]:'empty'));if(click)el.onclick=()=>click(c);if(roles.includes(v)){const p=document.createElement('span');p.className='piece'+(last[v]?.[0]===r&&last[v]?.[1]===c?' recent':'')+(wins.has(r+','+c)?' winner':'');p.style.setProperty('--piece',color(v));el.append(p);}root.append(el)}));}
function columnButtons(id,legal,handler,disabled){$(id).replaceChildren();for(let c=0;c<7;c++){const b=document.createElement('button');b.textContent=c+1;b.setAttribute('aria-label','Drop in column '+(c+1));b.disabled=disabled||!legal.includes(c);b.onclick=()=>handler(c);$(id).append(b)}}
function render(){if(!data||screen!=='game')return;const s=data.state,c=data.config;const active=!s.gameOver&&c[s.currentPlayer]!=='person';$('status').textContent=s.gameOver?(data.winner==='draw'||!roles.includes(data.winner)?'Draw — board full':name(data.winner)+' wins!'):busy&&active?'Computer is thinking…':name(s.currentPlayer)+(s.currentPlayer==='human'&&mode==='challenge'?' — your turn':' to move');$('status').style.color=s.gameOver?'':color(s.currentPlayer);const canPlay=!busy&&!auto&&!s.gameOver&&!active;drawBoard('board',s.board,latestPositions(data.history),winning(s.board,data.winner),canPlay?col=>{if(data.legal.includes(col))move({col})}:null);columnButtons('columns',data.legal,col=>move({col}),!canPlay);$('legend').replaceChildren();$('last-moves').replaceChildren();for(const role of roles){const item=document.createElement('span');const dot=document.createElement('i');dot.className='dot';dot.style.setProperty('--piece',color(role));item.append(dot,document.createTextNode(name(role)));$('legend').append(item);const card=document.createElement('div');card.className='move-card';card.style.setProperty('--piece',color(role));const d=[...data.history].reverse().find(x=>x.role===role);const strong=document.createElement('strong');strong.textContent=name(role)+' — latest move';const p=document.createElement('div');p.textContent=d?'Column '+(d.col+1):'No move yet';card.append(strong,p);$('last-moves').append(card)}$('step').disabled=busy||auto||!active;$('play').disabled=busy||auto||!active;$('pause').disabled=!auto;$('menu').disabled=busy;$('restart').disabled=busy;const latest=[...data.history].reverse().find(d=>d.simulations!==null);$('last').textContent=latest?name(latest.role)+' · move '+latest.turn+' · '+(latest.reusedTree?'subtree retained':'fresh search'):'No AI decision yet.';$('metrics').replaceChildren();for(const [label,value] of [['New simulations',latest?.simulations],['Decision latency (ms)',latest?.elapsedMs?.toFixed(2)],['Retained nodes',latest?.retainedNodes],['Retained visits',latest?.retainedVisits],['Effective root visits',latest?.totalRootVisits],['New nodes',latest?.nodesCreated]]){const el=document.createElement('div');el.className='metric';const sm=document.createElement('small');sm.textContent=label;const st=document.createElement('strong');st.textContent=value??'—';el.append(sm,st);$('metrics').append(el)}$('log').replaceChildren();for(const d of [...data.history].reverse()){const tr=document.createElement('tr');for(const v of [d.turn,name(d.role),d.col+1,d.retainedVisits??'—']){const td=document.createElement('td');td.textContent=v;tr.append(td)}$('log').append(tr)}}
function pause(){auto=false;clearTimeout(timer);timer=null;render()}
function schedule(){clearTimeout(timer);if(screen==='game'&&!busy&&data&&!data.state.gameOver&&data.config[data.state.currentPlayer]!=='person'&&(mode==='challenge'||auto)){timer=setTimeout(()=>move(),450);}}
async function move(body={}){if(busy||screen!=='game'||!data||data.state.gameOver)return;busy=true;$('error').textContent='';render();try{data=await request('/api/step',body)}catch(e){$('error').textContent=e.message;auto=false;return;}finally{busy=false;render()}schedule();}
async function start(config){if(busy)return;pause();busy=true;$('start').disabled=true;try{data=await request('/api/reset',config);show('game');$('lab-controls').hidden=mode!=='lab';$('research').hidden=mode==='friend';$('research').open=mode==='lab';$('history').open=mode==='lab';$('rules').hidden=true;}catch(e){$('error').textContent=e.message;}finally{busy=false;$('start').disabled=false;render()}schedule();}
$('start').onclick=()=>start({human:mode==='lab'?$('human').value:'person',ai:mode==='friend'?'person':$('ai').value,budget:Number($('budget').value),seed:Number($('seed').value)});
$('restart').onclick=()=>start(data.config);$('menu').onclick=()=>{pause();show('home')};$('help').onclick=()=>{$('rules').hidden=!$('rules').hidden};$('step').onclick=()=>move();$('play').onclick=()=>{auto=true;move()};$('pause').onclick=pause;
// Tutorial boards are independent of the server and never affect live matches.
const lessons=[{title:'Horizontal win',copy:'Three of your pieces are side by side. Drop the fourth into column 4.',pieces:[[5,0,'human'],[5,1,'human'],[5,2,'human'],[5,5,'ai'],[5,6,'ai']]},{title:'Vertical win',copy:'Three of your pieces are stacked. Drop another into column 3.',pieces:[[5,2,'human'],[4,2,'human'],[3,2,'human'],[5,4,'ai'],[4,4,'ai']]},{title:'Diagonal win',copy:'Connect the three rising pieces by dropping into column 4.',pieces:[[5,0,'human'],[5,1,'ai'],[4,1,'human'],[5,2,'ai'],[4,2,'ai'],[3,2,'human'],[5,3,'ai'],[4,3,'ai'],[3,3,'ai']]}];
let lesson=0,pboard,solved=false;
function practiceReset(){const l=lessons[lesson];pboard=Array.from({length:6},()=>Array(7).fill(null));for(const [r,c,v] of l.pieces)pboard[r][c]=v;solved=false;$('practice-title').textContent='Practice '+(lesson+1)+' of 3 — '+l.title;$('practice-copy').textContent=l.copy;$('practice-status').textContent='Choose a column.';$('practice-next').disabled=true;$('practice-next').textContent=lesson===2?'Finish tutorial':'Next example';drawPractice();}
function drawPractice(){const legal=Array.from({length:7},(_,c)=>c).filter(c=>!pboard[0][c]);drawBoard('practice-board',pboard,{},winning(pboard,'human'),solved?null:practiceMove);columnButtons('practice-columns',legal,practiceMove,solved);}
function practiceMove(c){if(solved||pboard[0][c])return;let r=5;while(pboard[r][c])r--;pboard[r][c]='human';if(winning(pboard,'human').size){solved=true;$('practice-status').textContent='Great! Four connected pieces — you win.';$('practice-next').disabled=false;}else{pboard[r][c]=null;$('practice-status').textContent='Not quite. Try a column that completes the four-piece line.';}drawPractice();}
$('practice-retry').onclick=practiceReset;$('practice-next').onclick=()=>{if(!solved)return;if(++lesson===lessons.length)show('home');else practiceReset()};$('practice-back').onclick=()=>show('home');
</script></body></html>
`;
function json(res, status, data) {res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
async function body(req) {let text='';for await(const chunk of req){text+=chunk;if(text.length>8192)throw new Error('Request too large.');}return text?JSON.parse(text):{};}
const server=http.createServer(async(req,res)=>{try{
  if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(page);return;}
  if(req.method==='GET'&&req.url==='/api/state'){json(res,200,snapshot());return;}
  if(req.method==='POST'&&['/api/reset','/api/step'].includes(req.url)){
    if(req.headers.origin && req.headers.origin!==`http://${HOST}:${PORT}`) {json(res,403,{error:'Use the local demo address.'});return;}
    const input=await body(req);if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid request.');
    if(req.url==='/api/reset')reset(input);else advance(input);json(res,200,snapshot());return;
  }
  json(res,404,{error:'Not found'});
}catch(e){json(res,400,{error:e.message});}});
server.listen(PORT,HOST,()=>console.log(`Connect Four research demo: http://${HOST}:${PORT}\nPress Ctrl+C to stop. No benchmark files are modified.`));
