// Offline bridge only: one process owns the simulated match and existing ticker.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {execFileSync} = require("node:child_process");
const path = require("node:path");
const {run, key, sha, modelPath, loadGameCore, loadHumanImitationModel} = require("./audit-local-human-imitation-pve.cjs");
const {generateBagStream} = require("../run-placement-v4-pve-gameplay-benchmark.js");
const root = "../..";
const server = root+"/dist/server/server/services/";
const client = root+"/dist/server/client/game/";
const {applyAuthoritativeInput} = require(server+"playerGameplayStep.js");
const {HUMAN_IMITATION_ACTIONS: actions,HUMAN_IMITATION_MODEL_SHA256} = require(server+"humanImitationModel.js");
const {normalizePlacement} = require(client+"ai/heuristic/placementGenerator.js");
const {generateReachablePlacements} = require(client+"ai/heuristic/reachablePlacementPlanner.js");
const {getBoardMetrics} = require(client+"core/boardMetrics.js");
const {simulatePlacement} = require(client+"ai/heuristic/simulatePlacement.js");
const outRoot = path.resolve("data/ml-experiments/human-imitation-sequential");
const old = "data/ml-experiments/human-imitation-local-first-miss-audit/";
const data = "data/datasets/human-mixed-training-ready-v1/run1/";
const read = name => JSON.parse(fs.readFileSync(name,"utf8"));
const digest = name => sha(fs.readFileSync(name));
const encode = x => JSON.stringify(x);
const ids = (prefix,n) => Array.from({length:n},(_,i)=>({
    seed:`hi3-${prefix}-${String(i+1).padStart(2,"0")}`,
    id:`ae000000-0000-4000-8000-${sha(prefix+"|"+i).slice(0,12)}`,
}));
const archived = ids("archive",12).map((_,i)=>({
    seed:`local-g-causal-heldout-dec02-v2-${String(i+1).padStart(2,"0")}`,
    id:`dc021200-0000-4000-8000-${String(i+1).padStart(12,"0")}`,
}));
const riskTurns = [6,20,38,55,72,85];
const actionTurns = [3,12,28];
const mean = a => a.reduce((s,x)=>s+x,0)/a.length;
const min = a => Math.min(...a);
const dot = (a,b) => a.reduce((s,x,i)=>s+x*b[i],0);
const input = (core,state,action) => applyAuthoritativeInput(state,{action,pieceIndex:state.pieceIndex,tick:state.currentTick},core);
const exact = lock => lock ? lock.goal !== null && lock.goal===lock.actual : null;
const pickLock = (r,turn)=>r.lockRows.find(l=>l.index===turn);

function profile(r) {
    return {seed:r.seed,bagSha:r.bagSha,turns:r.advancedLocks,lines:r.linesCleared,terminal:r.terminal,
        fallback:r.fallback,counts:r.eventCounts,exact:r.lockRows.map(exact),inputs:r.headings};
}

function stateMark(e) {
    const {state,goal,history,seed,episode,turnStep,now,lockClock,last,timer}=e;
    return sha(encode({state,goal,history,seed,episode,turnStep,now,lockClock,last,timer}));
}

async function retryGame(core,model,pin,limit,{mode="current",fork}={}) {
    let env, active, number=0, forkState;
    const events=[];
    const r=await run(core,model,pin,"G",null,limit,{
        predict(e,call) {
            env=e;
            active=null;
            // The G selector calls the injected retry hook while selecting this prediction.
            const result=call(e.select);
            if (active) {
                active.delay=result.delayMs;
                const orig=active.wait ? result : call(()=>active.original);
                active.originalDelay=orig.delayMs;
                active.uniform=orig.uniform;
                const anchor=e.last?.turn===active.turn?e.last.at:null;
                active.originalDue=(anchor??e.now+1)+(orig.delayMs??0);
            }
            return result;
        },
        retry(original,replacement) {
            const wait=mode==="wait"||fork===number;
            active={number:number++,turn:env.state.pieceIndex,time:env.now,original,replacement,wait,
                holdUsed:env.state.holdUsedThisDrop, height:getBoardMetrics(env.state.board).maxHeight,
                goal:env.goal.key,mark:stateMark(env)};
            if (fork===active.number) {
                forkState={state:structuredClone(env.state),goal:env.goal,history:env.history.slice(),seed:env.seed,
                    turnStep:env.turnStep,now:env.now,lockClock:env.lockClock,last:env.last,timer:env.timer};
            }
            events.push(active);
            return wait;
        },
        guard(ev) {
            if (active?.wait&&ev.turn===active.turn&&ev.action===active.original) active.guard=ev;
        },
        stop(locks) {return fork!==undefined && forkState && locks.some(l=>l.index===forkState.state.pieceIndex);},
    });
    return {r,events,forkState};
}

function reason(now, wait) {
    if(now===null||wait===null) return "unobserved";
    return now ? wait?"both_exact":"current_only" : wait?"wait_only":"both_missed";
}
async function stage1(core,model) {
    const prev=read(old+"independent-baseline-v2.json").rows.map(x=>x.g);
    const cur=read(old+"independent-candidate-v2.json").rows.map(x=>x.g);
    const archive=[], picks=[], forks=[];
    for(const [i,pin] of archived.entries()){
        const {r,events}=await retryGame(core,model,pin,200);
        assert.equal(r.bagSha,cur[i].bagSha);
        assert.deepEqual(r.lockRows.map(exact),cur[i].exactByTurn);
        const common=Math.min(prev[i].exactByTurn.length,cur[i].exactByTurn.length);
        const late=r.lockRows.slice(common).filter(l=>!exact(l)).map(l=>({
            lock:l, eventNumbers:events.filter(e=>e.turn===l.index).map(e=>e.number),
        }));
        archive.push({seed:pin.seed,events,late});
        picks.push({pin,r,events,late});
    }
    const plan=[], seen=new Set();
    function add(p,e) {
        const k=p.pin.seed+"|"+e?.number;
        if(e&&!seen.has(k)&&plan.length<24){seen.add(k);plan.push({...p,e});}
    }
    // Cover all late-miss turns with an intervention first; then represent multiple games per stratum.
    for(const p of picks)for(const late of p.late) add(p,p.events.find(e=>e.turn===late.lock.index));
    for(const select of [e=>e.holdUsed,e=>e.height>=16,e=>e.turn<=25,e=>true]){
        for(const p of picks) add(p,p.events.find(e=>select(e)&&!seen.has(p.pin.seed+"|"+e.number)));
    }
    for(const {pin,e,r} of plan){
        const alt=await retryGame(core,model,pin,e.turn,{fork:e.number});
        const fork=alt.events.find(x=>x.number===e.number);
        assert.equal(fork?.mark,e.mark,"REPLAY_DIVERGED_BEFORE_RESELECTION");
        assert.deepEqual(alt.r.lockRows.slice(0,e.turn-1),r.lockRows.slice(0,e.turn-1));
        const now=exact(pickLock(r,e.turn)), wait=exact(pickLock(alt.r,e.turn));
        assert.ok(!fork.guard||fork.guard.now>=fork.guard.due);
        forks.push({seed:pin.seed,original:e,wait:fork,state:alt.forkState,
            goalLock:{current:pickLock(r,e.turn)??null,wait:pickLock(alt.r,e.turn)??null},outcome:reason(now,wait)});
    }
    const final=[];
    for(const pin of ids("wait-final",8)){
        const a=await retryGame(core,model,pin,100);
        const b=await retryGame(core,model,pin,100,{mode:"wait"});
        final.push({base:profile(a.r),candidate:profile(b.r),interventions:[a.events.length,b.events.length]});
    }
    return {archive,forks,final};
}

function shape(cells) {
    const r=min(cells.map(c=>c.row)), c=min(cells.map(c=>c.col));
    return cells.map(p=>`${p.row-r}:${p.col-c}`).sort().join(";");
}

function actionFeatures(e,blocked) {
    const state=e.state, target=e.goal.positions.map(p=>({row:Math.floor(p/10),col:p%10}));
    const current=normalizePlacement(state.activePiece).cells;
    const scalar=(k,s)=> (min(target.map(p=>p[k]))-min(current.map(p=>p[k])))/s;
    return [1,scalar("col",10),scalar("row",40),Number(state.activePiece.pieceType===e.goal.pieceType),
        Number(shape(current)===shape(target)),
        Number(blocked==="move_left"),Number(blocked==="move_right"),Number(blocked!==undefined)];
}

function legalActions(core, e) {
    return actions.filter(action=>{
        if(action==="hold"&&(!e.goal.useHold||e.state.holdUsedThisDrop))return false;
        const r=input(core,structuredClone(e.state),action);
        if(!r.ok)return false;
        const locked=r.placementResult?.lockedPiece;
        return !locked||key(locked,e.state.holdUsedThisDrop)===e.goal.key;
    });
}
function rescore(prob,x,w) {
    if (!w || w.every(row=>row.every(v=>v===0))) return prob;
    const scores=prob.map((p,i)=>p*Math.exp(Math.max(-0.75,Math.min(0.75,dot(x,w[i])))));
    const total=scores.reduce((a,b)=>a+b,0);
    return scores.map(p=>p/total);
}
async function actionGame(core,model,pin,limit,{executor,w,site,forced,once=false,collect=true,rank}={}) {
    const sites=[], decisions=[];
    let lastBlocked, turn, count=0, occurrence;
    const r=await run(core,model,pin,"G",null,limit,{
        retry:()=>executor==="wait",
        rank,
        guard(ev) {lastBlocked=ev.ok?null:ev.action;},
        predict(e,call){
            if(turn!==e.state.pieceIndex){turn=e.state.pieceIndex;count=0;lastBlocked=undefined;}
            const index=count++;
            const x=actionFeatures(e,lastBlocked);
            const wanted=collect&&actionTurns.includes(turn)&&index===1;
            const atSite=site?.turn===turn&&site.index===index;
            let p;
            const result=call(prob=>{
                p=prob.slice();
                // Keep all existing runtime selector masks and apply frozen T to the chosen button.
                const picked=e.select(rescore(prob,x,once&&!atSite?null:w));
                return atSite&&forced!==undefined?forced:picked;
            });
            if(wanted){
                occurrence={turn,index,x,mark:stateMark(e),legal:legalActions(core,e),p,
                    chosen:result.action,delay:result.delayMs};
                if(site?.turn===turn&&site.index===index) assert.equal(occurrence.mark,site.mark,"ACTION_FORK_PREFIX_CHANGED");
                sites.push(occurrence);
            }
            if (limit===12) decisions.push([turn,index,p,result.action,result.delayMs,e.now]);
            return result;
        },
        stop:locks=>Boolean(site&&occurrence?.turn===site.turn&&locks.some(l=>l.index===site.turn)),
    });
    return {r, sites, decisions};
}
async function actionData(core,model,executor) {
    const zero=actions.map(()=>Array(8).fill(0));
    const pin=ids("action-train",6)[0];
    const a=await actionGame(core,model,pin,12,{executor});
    const z=await actionGame(core,model,pin,12,{executor,w:zero});
    assert.deepEqual(z.decisions,a.decisions);
    assert.deepEqual(profile(z.r),profile(a.r));
    assert.deepEqual(z.r.lockRows,a.r.lockRows);
    const out={zeroParity:{predictions:a.decisions.length,turns:a.r.advancedLocks},train:[],monitor:[],final:[]};
    for(const [label,n] of [["train",6],["monitor",3],["final",8]]){
        for(const p of ids("action-"+label,n)){
            const base=await actionGame(core,model,p,30,{executor});
            for(const t of actionTurns){
                const site=base.sites.find(s=>s.turn===t);
                const row={seed:p.seed,turn:t,site:site??null, base:exact(pickLock(base.r,t)),outcomes:{}};
                if(site){
                    for(const forced of site.legal){
                        const replay=await actionGame(core,model,p,t,{executor,site,forced});
                        assert.ok(replay.sites.some(s=>s.turn===t&&s.mark===site.mark));
                        assert.deepEqual(replay.r.lockRows.slice(0,t-1),base.r.lockRows.slice(0,t-1));
                        row.outcomes[forced]={exact:exact(pickLock(replay.r,t)),delay:replay.sites.find(s=>s.turn===t).delay};
                        if(forced===site.chosen) assert.equal(row.outcomes[forced].exact,row.base);
                    }
                }
                out[label].push(row);
            }
        }
    }
    return out;
}
async function actionFinal(core,model,executor,w) {
    const final=[];
    for(const pin of ids("action-final",8)){
        const base=await actionGame(core,model,pin,90,{executor});
        const next=await actionGame(core,model,pin,90,{executor,w});
        const sites=[];
        for(const t of actionTurns) {
            const a=base.sites.find(s=>s.turn===t);
            if(!a){sites.push({turn:t,sameState:false});continue;}
            const fork=await actionGame(core,model,pin,t,{executor,w,site:a,once:true});
            const b=fork.sites.find(s=>s.turn===t);
            assert.equal(a.mark,b?.mark);
            assert.deepEqual(fork.r.lockRows.slice(0,t-1),base.r.lockRows.slice(0,t-1));
            sites.push({turn:t,base:a,candidate:b,sameState:true,
                baseExact:exact(pickLock(base.r,t)),candidateExact:exact(pickLock(fork.r,t))});
        }
        final.push({base:profile(base.r),candidate:profile(next.r),sites});
    }
    return final;
}

function placementPool(core,state) {
    const list = (s,useHold)=>generateReachablePlacements(s.board,s.activePiece).flatMap(({placement})=>{
        const cells=normalizePlacement(placement).cells;
        if(cells.some(c=>c.row<0||c.row>=40||c.col<0||c.col>=10))return [];
        return [{key:key(placement,useHold),useHold,pieceType:placement.pieceType,
            positions:cells.map(c=>c.row*10+c.col).sort((a,b)=>a-b)}];
    });
    const entries=list(state,false);
    if(!state.holdUsedThisDrop) {
        const swapped=structuredClone(state);
        const held=input(core,swapped,"hold");
        if(held.holdResult&&!swapped.gameOver) entries.push(...list(swapped,true));
    }
    return [...new Map(entries.map(g=>[g.key,g])).values()].sort((a,b)=>a.key<b.key?-1:1);
}
function rankPlacement(core,model,state) {
    const candidates=placementPool(core,state);
    const ranked=model.rank({boardOccupancy40:state.board.map(row=>row.map(cell=>Number(cell!==null))),
        currentPiece:state.activePiece.pieceType,heldPiece:state.holdPieceType,nextPiece:state.pieceQueue[0]},
        candidates,candidates.map(g=>g.key));
    return {state,candidates,ranked};
}
function closeCandidates({candidates,ranked}) {
    if(!ranked.selected)return [];
    const best=ranked.scores[candidates.findIndex(g=>g.key===ranked.selected.key)];
    const list=candidates.map((goal,i)=>({goal,score:ranked.scores[i]})).filter(x=>
        x.goal.useHold===ranked.selected.useHold&&x.score>=best-1)
        .sort((a,b)=>b.score-a.score||(a.goal.key<b.goal.key?-1:1)).slice(0,3);
    if (list.length) assert.equal(list[0].goal.key,ranked.selected.key);
    return list;
}
function placeExact(core,state,goal) {
    if(goal.useHold&&!state.holdUsedThisDrop){
        const h=input(core,state,"hold");
        if(!h.holdResult||state.phase!=="playing")return null;
    }
    const option=generateReachablePlacements(state.board,state.activePiece)
        .find(({placement})=>key(placement,goal.useHold)===goal.key);
    if(!option)return null;
    const cmds=option.plannedActions;
    let r;
    for(const cmd of cmds){
        r=input(core,state,cmd);
        if(!r.ok)return null;
        if(r.placementResult)break;
    }
    const p=r?.placementResult;
    if(!p||key(p.lockedPiece,goal.useHold)!==goal.key)return null;
    return p;
}
function staticPlacement(core,state,goal) {
    const swap=goal.useHold&&!state.holdUsedThisDrop;
    const s=swap?structuredClone(state):state;
    if(swap&&!input(core,s,"hold").holdResult)return null;
    const p=generateReachablePlacements(s.board,s.activePiece).find(q=>key(q.placement,goal.useHold)===goal.key);
    const simulated=p&&simulatePlacement(state.board,p.placement);
    if(!simulated)return null;
    const m=getBoardMetrics(simulated.boardAfter);
    const publicNext=swap&&state.holdPieceType===null?null:state.pieceQueue[0];
    const spawn=publicNext===null?null:Boolean(core.getSpawnedPiece(simulated.boardAfter,publicNext));
    const vector=[m.holes/50,m.maxHeight/40,m.aggregateHeight/400,m.bumpiness/100,
        simulated.linesCleared/4,Number(spawn===true),Number(spawn!==null),Number(simulated.gameOver),
        ...m.columnHeights.map(h=>h/40),
        ...["bar","eleft","eright","ess","square","tree","zee"].map(piece=>Number(piece===publicNext))];
    return {vector, spawn,holes:m.holes,height:m.maxHeight,lines:simulated.linesCleared};
}
function futureQueue(bag,state,seed) {
    const nextIndex=bag.length-state.pieceQueue.length;
    assert.equal(bag[nextIndex],state.pieceQueue[0]);
    // Draw a fresh suffix without looking at the hidden real bag suffix.
    const dealt=new Set(bag.slice(nextIndex-nextIndex%7,nextIndex+1));
    const fresh=generateBagStream(seed,126);
    return [state.pieceQueue[0],...fresh.slice(0,7).filter(x=>!dealt.has(x)),...fresh.slice(7)];
}
function exactFollow(core,model,initial,goal,future) {
    const s=structuredClone(initial);
    s.pieceQueue=future.slice();
    if(!placeExact(core,s,goal))return {ended:null,completed:0};
    for(let t=0;t<=16;t++){
        if(s.phase==="gameOver")return {ended:true,completed:t};
        if(t===16)return {ended:false,completed:t};
        const {ranked}=rankPlacement(core,model,s);
        if(!ranked.selected||!placeExact(core,s,ranked.selected))return {ended:null,completed:t};
    }
}
async function riskData(core,model) {
    const out={train:[],monitor:[],final:[]};
    for(const [split,n] of [["train",6],["monitor",4],["final",8]]){
        for(const p of ids("risk-"+split,n)){
            const selected=new Map();
            await run(core,model,p,"P-oracle",null,90,{
                rank(e){
                    const turn=e.state.pieceIndex;
                    if(riskTurns.includes(turn)&&!selected.has(turn)){
                        selected.set(turn,{...e,state:structuredClone(e.state)});
                    }
                },
            });
            for(const turn of riskTurns){
                const e=selected.get(turn);
                const row={seed:p.seed,turn,board:e?sha(encode(e.state.board)):null,
                    inputHeight:e?getBoardMetrics(e.state.board).maxHeight:null,candidates:[]};
                if(e){
                    const list=closeCandidates(e);
                    if(list.length>1){
                        const futures=Array.from({length:3},(_,i)=>futureQueue(e.bag,e.state,p.seed+"|"+turn+"|future|"+i));
                        row.futures=futures.map(f=>sha(encode(f)));
                        for(const {goal,score} of list){
                            const info=staticPlacement(core,e.state,goal);
                            assert.ok(info);
                            row.candidates.push({goal:goal.key,score,...info,outcomes:futures.map(f=>exactFollow(core,model,e.state,goal,f))});
                        }
                    }
                }
                out[split].push(row);
            }
        }
    }
    return out;
}
function riskRank(core,weights) {
    return e=>{
        if(!weights||!e.ranked.selected)return e.ranked.selected;
        const rows=closeCandidates(e).map(({goal})=>{
            const info=staticPlacement(core,e.state,goal);
            return {goal,risk:info?1/(1+Math.exp(-(dot(info.vector,weights.coef)+weights.intercept))):1};
        });
        const best=rows.reduce((a,b)=>a.risk<=b.risk?a:b,rows[0]);
        return rows[0].risk-best.risk>=0.10?best.goal:e.ranked.selected;
    };
}
async function riskFinal(core,model,config) {
    const rank=riskRank(core,config.risk), final=[];
    for(const p of ids("risk-final",8)){
        const basic=await run(core,model,p,"P-oracle",null,90,{});
        const optimal=await run(core,model,p,"P-oracle",null,90,{rank});
        const base=await actionGame(core,model,p,90,{executor:config.executor,w:config.action,collect:false});
        const candidate=await actionGame(core,model,p,90,{executor:config.executor,w:config.action,collect:false,rank});
        final.push({exactBase:profile(basic),exactCandidate:profile(optimal),base:profile(base.r),candidate:profile(candidate.r)});
    }
    return final;
}
function humanP(core,model,config) {
    const gain=riskRank(core,config.risk);
    const validation=fs.readFileSync(data+"validation.jsonl","utf8").trim().split("\n");
    return validation.map(JSON.parse).filter(d=>d.cohort==="primary40"&&d.eligibility.P.eligible).map(d=>{
        const proxy=d.observations.turnStartProxy;
        const board=proxy.boardOccupancy40.map(row=>row.map(cell=>cell?"bar":null));
        const active=core.getSpawnedPiece(board,proxy.currentPiece);
        const expected=Number(d.labels.holdDuringTurn)+"|"+d.labels.selectedPlacement.physicalClassKey;
        if(!active)return {game:d.gameId,expected,base:null,candidate:null};
        const state={board,activePiece:active,pendingPiece:{...active},phase:"playing",pieceIndex:1,currentTick:0,
            holdPieceType:proxy.heldPiece,holdUsedThisDrop:false,pieceQueue:[proxy.nextPiece],
            lockDelay:core.createLockDelay(active.row),pendingGarbageQueue:[]};
        const e=rankPlacement(core,model,state);
        return {game:d.gameId,expected,base:e.ranked.selected?.key??null,candidate:gain(e)?.key??null};
    });
}

async function main() {
    const [mode,revision,configFile]=process.argv.slice(2);
    assert.match(revision??"",/^[a-z0-9][a-z0-9-]*$/);
    const handlers={stage1,actionData,actionFinal,riskData,riskFinal,humanP};
    assert.ok(Object.hasOwn(handlers,mode));
    const dest=path.join(outRoot,revision,mode+".json");
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    assert.ok(!fs.existsSync(dest),"OUTPUT_ALREADY_EXISTS");
    const names=["scripts/ml/run-human-imitation-sequential.cjs","scripts/ml/audit-local-human-imitation-pve.cjs",
        "src/server/services/humanImitationLocalPve.ts","dist/server/server/services/humanImitationLocalPve.js",
        "dist/server/server/services/authoritativeTickerService.js","dist/server/server/services/matchService.js",
        "dist/server/server/services/humanImitationPendingInputPreflight.js","dist/server/server/services/playerGameplayStep.js",
        "dist/server/server/services/humanImitationModel.js","dist/server/client/game/core/piece.js",modelPath,
        data+"manifest.json",data+"validation.jsonl"];
    const readFingerprints=()=>Object.fromEntries(names.map(n=>[path.relative(process.cwd(),n),digest(n)]));
    const fingerprints=readFingerprints();
    assert.equal(digest(modelPath),HUMAN_IMITATION_MODEL_SHA256);
    const config=configFile?read(configFile):{};
    assert.ok(!config.executor||["current","wait"].includes(config.executor));
    const [core,model]=await Promise.all([loadGameCore(),loadHumanImitationModel(modelPath,"buffer20-v1")]);
    const args=mode==="actionData"?[config.executor]:mode==="actionFinal"?[config.executor,config.action]:[config];
    const rows=await handlers[mode](core,model,...args);
    assert.deepEqual(readFingerprints(),fingerprints);
    fs.writeFileSync(dest,encode({mode,fingerprints,node:process.version,head:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),rows})+"\n",{flag:"wx"});
    console.log(mode+": saved "+dest);
}
main().catch(e=>{console.error(e.stack);process.exitCode=1});
