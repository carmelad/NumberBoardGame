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
const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connect Four | Search Research Lab</title><style>
*{box-sizing:border-box}body{margin:0;background:#f4f6f8;color:#16273b;font:15px/1.5 system-ui,sans-serif}main{max-width:1160px;margin:auto;padding:30px 24px}h1{font-size:32px;margin:4px 0 5px;letter-spacing:-1px}h2{font-size:18px;margin:0 0 12px}p{margin:5px 0 16px;color:#536479}.eyebrow{font-size:11px;text-transform:uppercase;letter-spacing:2px;color:#237867;font-weight:800}.layout{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:20px}.panel{background:white;border:1px solid #dce3e9;border-radius:14px;padding:20px;margin-bottom:18px}.controls{display:flex;flex-wrap:wrap;gap:12px;align-items:end}label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:650}select,input,button{font:inherit;border:1px solid #c7d2dc;border-radius:7px;padding:8px 10px;background:white;color:#16273b}button{cursor:pointer;font-weight:650}button.primary{background:#176c5c;color:white;border-color:#176c5c}button:disabled{opacity:.45;cursor:not-allowed}.board{background:#173e64;padding:12px;border-radius:12px;display:grid;grid-template-columns:repeat(7,1fr);gap:8px}.cell{aspect-ratio:1;border-radius:50%;background:#e9eff4;border:2px solid #123453;box-shadow:inset 0 3px 6px #0002}.cell.red{background:#e25555}.cell.gold{background:#f6c44e}.columns{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;margin-bottom:8px}.columns button{padding:7px 0}.legend{display:flex;gap:18px;flex-wrap:wrap;margin:12px 0}.dot{display:inline-block;width:13px;height:13px;border-radius:50%;margin-right:6px}.redDot{background:#e25555}.goldDot{background:#f6c44e}.status{font-size:17px;font-weight:750;margin:12px 0}.metrics{display:grid;grid-template-columns:1fr 1fr;gap:8px}.metric{background:#f4f7fa;border-radius:8px;padding:10px}.metric small{display:block;color:#536479;font-size:11px}.metric strong{font-size:21px}.actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.log{max-height:250px;overflow:auto;font-size:12px}table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:7px 4px;border-bottom:1px solid #e5ebef}th{color:#536479;font-weight:600}#error{color:#a12b32;white-space:pre-wrap}footer{font-size:12px;color:#536479}@media(max-width:760px){.layout{grid-template-columns:1fr}main{padding:16px}.board{gap:5px;padding:8px}}
</style></head><body><main><div class="eyebrow">CS 480 · Supplementary research environment</div><h1>Connect Four Search Lab</h1><p>Compare fresh Monte Carlo Tree Search with persistent subtree reuse. Local demonstration only — separate from Number Board Game.</p><div class="panel controls"><label>Red (first player)<select id="human"><option value="mcts">Standard MCTS</option><option value="mctsReuse">MCTS Tree Reuse</option><option value="person">Human player</option></select></label><label>Gold (second player)<select id="ai"><option value="mctsReuse">MCTS Tree Reuse</option><option value="mcts">Standard MCTS</option><option value="person">Human player</option></select></label><label>New simulations / decision<select id="budget"><option>100</option><option>500</option><option>1000</option></select></label><label>Seed<input id="seed" type="number" min="0" max="4294967293" value="3000" style="width:110px"></label><button class="primary" id="reset">Apply &amp; reset</button></div><div class="layout"><section class="panel"><h2>Live game</h2><div class="legend"><span><i class="dot redDot"></i><span id="redLabel"></span></span><span><i class="dot goldDot"></i><span id="goldLabel"></span></span></div><div id="status" class="status" aria-live="polite">Loading…</div><div class="columns" id="columns"></div><div class="board" id="board" role="img" aria-label="Connect Four board"></div><div class="actions"><button id="step" class="primary">Step AI</button><button id="play">Auto play</button><button id="pause">Pause</button></div><p id="error" role="alert"></p></section><section><div class="panel"><h2>Latest AI decision</h2><p id="last">No AI decision yet.</p><div class="metrics" id="metrics"></div></div><div class="panel"><h2>Move history</h2><div class="log"><table><thead><tr><th>Turn</th><th>Agent</th><th>Column</th><th>Retained visits</th></tr></thead><tbody id="log"></tbody></table></div></div></section></div><footer>Uses engine/connectFour.js and agents/mctsCore.js. The interactive demo does not write experimental records. Timing is illustrative, not a replacement for the archived formal benchmarks.</footer></main><script>
const $=id=>document.getElementById(id);const labels={person:'Human',mcts:'Standard MCTS',mctsReuse:'Tree Reuse'};let data=null,busy=false,auto=false,timer=null;
async function request(path,body){const response=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw Error(result.error||'Request failed');return result;}
function render(){if(!data)return;const s=data.state,c=data.config;const active=!s.gameOver&&c[s.currentPlayer]!=='person';$('redLabel').textContent=labels[c.human];$('goldLabel').textContent=labels[c.ai];$('status').textContent=s.gameOver?(data.winner==='draw'?'Draw':(data.winner==='human'?'Red':'Gold')+' wins — '+labels[c[data.winner]]):(s.currentPlayer==='human'?'Red':'Gold')+' to move · '+labels[c[s.currentPlayer]];$('board').replaceChildren();for(const row of s.board)for(const v of row){const el=document.createElement('div');el.className='cell'+(v==='human'?' red':v==='ai'?' gold':'');$('board').append(el)}$('columns').replaceChildren();for(let col=0;col<7;col++){const b=document.createElement('button');b.textContent=col+1;b.setAttribute('aria-label','Drop in column '+(col+1));b.disabled=busy||auto||s.gameOver||active||!data.legal.includes(col);b.onclick=()=>move({col});$('columns').append(b)}$('step').disabled=busy||auto||!active;$('play').disabled=busy||auto||!active;$('pause').disabled=!auto;$('reset').disabled=busy;const latest=[...data.history].reverse().find(d=>d.simulations!==null);$('last').textContent=latest?labels[latest.agent]+' · turn '+latest.turn+' · column '+(latest.col+1)+(latest.reusedTree?' · subtree retained':' · fresh search'):'No AI decision yet.';const fields=[['New simulations',latest?.simulations],['Decision latency (ms)',latest?.elapsedMs?.toFixed(2)],['Retained nodes',latest?.retainedNodes],['Retained visits',latest?.retainedVisits],['Effective root visits',latest?.totalRootVisits],['New nodes created',latest?.nodesCreated]];$('metrics').replaceChildren();for(const [label,value] of fields){const el=document.createElement('div');el.className='metric';const sm=document.createElement('small');sm.textContent=label;const strong=document.createElement('strong');strong.textContent=value??'—';el.append(sm,strong);$('metrics').append(el)}$('log').replaceChildren();for(const d of [...data.history].reverse()){const tr=document.createElement('tr');for(const value of [d.turn,labels[d.agent],d.col+1,d.retainedVisits??'—']){const td=document.createElement('td');td.textContent=value;tr.append(td)}$('log').append(tr)}}
function pause(){auto=false;clearTimeout(timer);render()}
async function move(body={}){if(busy)return;busy=true;$('error').textContent='';render();try{data=await request('/api/step',body)}catch(e){$('error').textContent=e.message;pause()}finally{busy=false;render()}if(auto){if(data.state.gameOver||data.config[data.state.currentPlayer]==='person')pause();else timer=setTimeout(()=>move(),550)}}
$('step').onclick=()=>move();$('play').onclick=()=>{auto=true;move()};$('pause').onclick=pause;$('reset').onclick=async()=>{pause();busy=true;render();$('error').textContent='';try{data=await request('/api/reset',{human:$('human').value,ai:$('ai').value,budget:Number($('budget').value),seed:Number($('seed').value)})}catch(e){$('error').textContent=e.message}finally{busy=false;render()}};request('/api/state').then(d=>{data=d;render()}).catch(e=>$('error').textContent=e.message);
</script></body></html>`;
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
