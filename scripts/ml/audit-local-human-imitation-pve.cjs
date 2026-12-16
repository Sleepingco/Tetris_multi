const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const {readFile, writeFile} = require("node:fs/promises");
const {resolve} = require("node:path");
const {generateBagStream} = require("../../scripts/run-placement-v4-pve-gameplay-benchmark.js");
const matchApi=require("../../dist/server/server/services/matchService.js");
const originalInput=matchApi.applyAuthoritativeInputToMatchPlayerState;
let activeAudit=null;
const preflight = require("../../dist/server/server/services/humanImitationPendingInputPreflight.js");
const createPreflight = preflight.createHumanImitationPendingInputPreflight;
preflight.createHumanImitationPendingInputPreflight = options => {
    const t = () => activeAudit;
    const wrap = {...options,
        async predict(state, goal) {
            t()?.record("request", {goal});
            const proposal = await options.predict(state, goal);
            t()?.record("proposal", proposal);
            return proposal;
        },
        canDispatch(state, action, dueAt) {
            const ok = options.canDispatch(state, action, dueAt);
            t()?.hooks?.guard?.({action, due:dueAt-t()?.origin, now:options.now()-t()?.origin, ok, turn:state.pieceIndex});
            t()?.record("guard", {action, due: dueAt - t()?.origin, ok});
            return ok;
        },
        dispatch(input) {
            t()?.record("dispatch", input);
            const result = options.dispatch(input);
            t()?.record("dispatchResult", {result, action: input.action});
            return result;
        },
        record(evidence) { t()?.record("controller", evidence); return options.record?.(evidence); },
    };
    const controller = createPreflight(wrap);
    return {...controller, tick() {
        const result = controller.tick();
        // A prediction completing after its deadline can dispatch without a scheduled event.
        if (result.kind === "scheduled" || result.kind === "cancelled") {
            t()?.record(result.kind, result.dueAt ? {due: result.dueAt - t()?.origin} : {});
        }
        return result;
    }};
};
matchApi.applyAuthoritativeInputToMatchPlayerState=(room,player,input,core,options)=>{
    const trace=activeAudit?.room===room&&activeAudit.player===player ? activeAudit : null;
    const held=trace?.state.holdUsedThisDrop;
    const before = trace?.view();
    if (trace) assert.equal(input.pieceIndex,before.pieceIndex,"STALE_INPUT");
    const result=originalInput(room,player,input,core,options);
    trace?.record("apply", {input,before,ok:result.ok,reason:result.reason,expired:!!result.inputExpiredBeforeApply});
    if (trace && result.gameplayResult?.placementResult) trace.lock(result.gameplayResult.placementResult,held,
        result.inputExpiredBeforeApply?"expiry-before-input":"input",before);
    return result;
};
const {createAuthoritativeTickerService} = require("../../dist/server/server/services/authoritativeTickerService.js");
const {normalizePlacement} = require("../../dist/server/client/game/ai/heuristic/placementGenerator.js");
const {generateReachablePlacements} = require("../../dist/server/client/game/ai/heuristic/reachablePlacementPlanner.js");
const {applyAuthoritativeInput, applyAuthoritativeGravityStep} = require("../../dist/server/server/services/playerGameplayStep.js");
const {getBoardMetrics} = require("../../dist/server/client/game/core/boardMetrics.js");
const {simulatePlacement} = require("../../dist/server/client/game/ai/heuristic/simulatePlacement.js");
const key=(piece,held)=>{
  const p=normalizePlacement(piece);
  return Number(held)+"|"+p.pieceType+"|"+p.cells.map(c=>c.row*10+c.col).sort((a,b)=>a-b)
    .map(i=>Math.floor(i/10)+":"+i%10).join(";");
};
const {loadGameCore} = require("../../dist/server/server/services/gameCoreLoader.js");
const {clearRoomsForTest,createRoom,startGame} = require("../../dist/server/server/services/roomService.js");
const {
    createMatch,getMatchState,resetMatches,applyGravityStepToMatchPlayerState,
} = require("../../dist/server/server/services/matchService.js");
const {loadHumanImitationModel,HUMAN_IMITATION_MODEL_SHA256,HUMAN_IMITATION_ACTIONS} = require("../../dist/server/server/services/humanImitationModel.js");
const pins = Array.from({length:20},(_,i)=>{
    const token=String(i+1).padStart(2,"0");
    return {seed:"local-g-survival-dec02-v1-"+token,id:"ca201200-0000-4000-8000-"+String(i+1).padStart(12,"0")};
});
const horizon=100, cap=200, timeCap=1_200_000, poll=100, maxWakes=160_000;
const modelPath=resolve("data/models/human-imitation-frozen-v1/model.json");
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
async function run(core, originalModel, pin, arm, branch = null, stateLimit = 200, hooks = null) {
    clearRoomsForTest();
    resetMatches();
    const human="local-endurance-human", roomId="GEND0001";
    const made=createRoom({playerId:human,nickname:"Fixture"},{mode:"pve",aiDifficulty:"normal",
        aiPolicy:"human_imitation",generateRoomId:()=>roomId});
    assert.ok(made.ok);
    const started=startGame(roomId,human); assert.ok(started.ok);
    const result=createMatch(started.room); assert.ok(result.ok);
    const match=result.match; match.gameId=pin.id;
    const ai=match.players.find(p=>p.playerType==="heuristic_ai");
    const state=ai.authoritativeState;
    const bag=generateBagStream(pin.seed,1_100);
    const board=core.createEmptyBoard(40,10);
    const active=core.getSpawnedPiece(board,bag[0]);
    Object.assign(state,{board,activePiece:active,pendingPiece:{...active},pieceQueue:bag.slice(1),
        lockDelay:core.createLockDelay(active.row),score:0,lines:0});
    const goalByPiece=new Map(), lockRows=[];
    const turnData = new Map(), choices = new Map(), headings = [];
    let aiTurn = state.pieceIndex;
    let firstFail = null, firstControl = null, branchTouched = false, survivalFork = null;
    function frame() {
        return { pieceIndex: state.pieceIndex, tick: state.currentTick, pose: {...state.activePiece},
            hold:state.holdPieceType, holdUsed:state.holdUsedThisDrop,next:state.pieceQueue.slice(0, 2),
            lock: {...state.lockDelay}, lockClock: playerClock(), now: now-origin };
    }
    function playerClock(){return ai.lockUpdatedAt === undefined ? null : ai.lockUpdatedAt-origin;}
    function ensureTurn() {
        if (!turnData.has(aiTurn)) turnData.set(aiTurn,{entry:{state:structuredClone(state),lockClock:playerClock(),now:now-origin},events:[]});
        return turnData.get(aiTurn);
    }
    function record(kind, fields = {}) {
        if (!firstFail) ensureTurn().events.push({kind,...frame(),...fields});
        hooks?.trace?.(kind, fields, frame(), state);
        if (kind === "apply" && !fields.expired) headings.push({action:fields.input.action,at:now-origin,turn:fields.input.pieceIndex});
        if (kind === "controller" && (fields.outcome === "blocked" || fields.outcome === "cancelled")) eventCounts[fields.outcome]++;
    }
    const eventCounts={blocked:0,cancelled:0};
    let oracleStalls=0;
    const model={
       rank(context, candidates, keys) {
          const ranked=originalModel.rank(context,candidates,keys);
          let selected=hooks?.rank?.({state,bag,ranked,candidates}) ?? ranked.selected;
          if (branch?.turn===state.pieceIndex) {
              const replacement=candidates.find(g=>g.key===branch.goal);
              assert.ok(replacement,"ALTERNATIVE_NOT_AVAILABLE");
              assert.equal(sha(JSON.stringify(state.board)),branch.boardSha);
              assert.equal(selected?.key,branch.originalGoal);
              selected=replacement;
              branchTouched=true;
          }
          if (arm==="P-oracle" && !hooks && !branch && !survivalFork && selected) {
              survivalFork = findSurvivalFork(core, state, selected, candidates);
          }
          choices.set(state.pieceIndex,{selected:selected?.key??null,candidates:keys.length});
          record("target", {goal:selected?.key??null});
          return {...ranked,selected};
       },
       predict(context,goal,history,seed,episode,turnStep,select){
         const pieceIndex=episode+1;
         if (state.pieceIndex===pieceIndex) goalByPiece.set(pieceIndex,goal);
         if (arm==="G") {
             const env={state,goal,history,seed,episode,turnStep,select,now:now-origin,lockClock:playerClock(),
                 timer:[...fires.values()][0]?.at-origin,last:headings.at(-1)??null,gravityMs:physicsAccumulator};
             const result=hooks?.predict?.(env, force => originalModel.predict(context,goal,history,seed,episode,turnStep,force))
                 ?? originalModel.predict(context,goal,history,seed,episode,turnStep,select);
             record("inference",{goal:goal.key,history:structuredClone(history), rng:result.uniform,
                 action:result.action, modelDelay:result.delayMs});
             return result;
         }
         if (goal.useHold && !state.holdUsedThisDrop) return {action:"hold",delayMs:0};
         const candidate=generateReachablePlacements(state.board,state.activePiece)
           .find(({placement})=>key(placement,state.holdUsedThisDrop)===goal.key);
         if(!candidate?.plannedActions.length){oracleStalls++;throw Error("ORACLE_STATIC_PATH_LOST")}
         return {action:candidate.plannedActions[0],delayMs:0};
       },
    };
    const recordLock=(p,held,cause,before)=>{
       const goal=goalByPiece.get(p.pieceIndex), actual=key(p.lockedPiece,held);
       assert.ok(!lockRows.some(x=>x.index===p.pieceIndex),"DUPLICATE_LOCK");
       const lock={index:p.pieceIndex,goal:goal?.key??null,actual,cause,lines:p.linesCleared,ended:!!p.gameOver,at:now-origin,
           choice:choices.get(p.pieceIndex), before, boardAfter:structuredClone(state.board)};
       lockRows.push(lock);
       if (p.linesCleared > 0) physicsAccumulator = -350;
       hooks?.trace?.("fixed", lock, frame(), state);
       if (!firstFail) {
           record("lock", {lock:{...lock,boardAfter:undefined}});
           const saved = turnData.get(p.pieceIndex);
           if (saved && goal && goal.key!==actual) firstFail={...saved,lock};
           else if (saved && goal && !firstControl) firstControl={...saved,lock};
           turnData.delete(p.pieceIndex);
       }
       aiTurn=p.pieceIndex+1;
    };

    const origin=1_000_000_000;
    let now=origin, wakeCount=0, lastIndex=1, advances=0, horizonAt=null;
    let physicsAccumulator=0;
    let physicsTick=false, expectedFall=false;
    let snapshots=0, maxTimers=0;
    const fires=new Map(), events=[], delivered=[], savedEnd=[], savedPlacements=[];
    activeAudit={room:roomId,player:ai.playerId,state,lock:recordLock,record,view:frame,origin,hooks};
    const socket={to(id){assert.equal(id,roomId);return {emit(name,value){
        if(name==="match:finish") delivered.push(value);
        if(name!=="game:authoritative:snapshot"||value.playerId!==ai.playerId)return;
        snapshots++;
        const index=value.snapshot.pieceIndex;
        if(index>lastIndex){
            assert.equal(index,lastIndex+1,"PIECE_INDEX_SKIPPED");
            advances++;lastIndex=index;
            if(advances===horizon)horizonAt=now-origin;
        }
    }};}};
    const ticker=createAuthoritativeTickerService({
        now:()=>now, setIntervalFn:()=>({unref(){}}),clearIntervalFn(){},
        setTimeoutFn(fn,delay){const token={unref(){}};
            fires.set(token,{fn,at:now+delay});
            maxTimers=Math.max(maxTimers,fires.size);
            assert.ok(fires.size<=1);return token;},
        clearTimeoutFn(token){fires.delete(token)},
        loadGameCore:async()=>core,
        localHumanImitation:{modelPath,eventTiming:true,recoverNoOpsByTurn:true,
          compareBlockedRetry:hooks?.retry,
          loadModel:async(path,rules)=>{assert.equal(path,modelPath);assert.equal(rules,"buffer20-v1");return model;},
          record:(type,reason)=>events.push({type,reason,at:now-origin,advances})},
        createGarbageHoleCol:()=>4,
        applyGravityStepToMatchPlayerState(room,player,engine,options){
            if(player===human) return {ok:true,reason:null,gravityResult:{kind:"skipped"},match};
            const held=state.holdUsedThisDrop, before=frame();
            const gravityOptions={...options};
            if (hooks?.trace) assert.equal(Boolean(gravityOptions.gravityDue), physicsTick && expectedFall, "OFFLINE_GRAVITY_CLOCK_DRIFT");
            if (!firstFail) ensureTurn();
            const result=applyGravityStepToMatchPlayerState(room,player,engine,options);
            record("physics",{before,due:!!gravityOptions.gravityDue,result:result.gravityResult?.kind??null});
            if(result.placementResult) recordLock(result.placementResult,held,"gravity",before);
            return result;
        },
        saveGameEventLog(log){savedEnd.push(log);return {ok:true,reason:null,log};},
        savePlacementDecisionLog(log){savedPlacements.push(log);return {ok:true,reason:null,log};},
    });
    const fallback=()=>events.find(e=>e.type==="fallback");
    const finished=()=>delivered.length>0||state.phase==="gameOver"||!!fallback()||advances>=stateLimit
        || Boolean(hooks?.stop?.(lockRows));
    ticker.startRoomTicker(roomId,socket);
    let age;
    try{
        for(let at=origin+poll;at<=origin+timeCap&&!finished();at+=poll){
            for(;;){
                const entry=fires.entries().next().value;
                if(!entry||entry[1].at>=at||finished())break;
                const [token,job]=entry;fires.delete(token);now=Math.max(now,job.at);
                assert.ok(++wakeCount<=maxWakes,"WAKE_LIMIT");
                await job.fn();
            }
            if(finished())break;
            physicsAccumulator+=poll;
            expectedFall=physicsAccumulator>=500;
            if(expectedFall) physicsAccumulator-=500;
            now=at;
            physicsTick=true;
            try { await ticker.tickRoom(roomId,socket,poll); }
            finally { physicsTick=false; }
        }
        age=now-origin;
        const previous=snapshots;
        ticker.stopRoomTicker(roomId);
        assert.equal(fires.size,0);
        await ticker.tickRoom(roomId,socket,poll);
        assert.equal(snapshots,previous,"POST_STOP_SNAPSHOT");
        assert.equal(savedPlacements.length,0,"PLACEMENT_STORAGE_CALLED");
        assert.equal(ai.expectedPlacementEventCount,0,"PLACEMENT_TARGET_WAS_COUNTED");
        if(state.phase==="gameOver"){
            assert.equal(delivered.length,1,"MISSING_TERMINAL_EVENT");
            assert.equal(savedEnd.length,1,"MISSING_GAME_OVER_LOG_CALL");
            assert.equal(delivered[0].loserPlayerId,ai.playerId);
            assert.equal(getMatchState(roomId).ok,false,"TERMINAL_MATCH_NOT_DELETED");
        }else{assert.equal(delivered.length,0)}
    }finally{ticker.stopAllRoomTickers();activeAudit=null;}
    const pace=events.find(e=>e.type==="pace")?.reason.match(/under100ms=(\d+) adjacentInputs=(\d+)/);
    assert.ok(pace,"PACE_MISSING");
    return {seed:pin.seed,branchTouched,survivalFork,firstFail,firstControl,lockRows,headings,eventCounts,bagSha:sha(Buffer.from(JSON.stringify(bag))),horizonReached:horizonAt!==null,
        horizonAt,advancedLocks:advances,linesCleared:state.lines,elapsedMs:age,
        terminal:state.phase==="gameOver"?delivered[0].reason:fallback()?"fallback":advances===stateLimit?"turn-cap":"time-cap",
        fallback:fallback()?.reason??null,finishEvents:delivered.length,parked:events.filter(e=>e.type==="parked").length,
        blocked:[...new Set(events.filter(e=>e.type==="blocked").map(e=>e.reason))],
        sentUnder100ms:Number(pace[1]),adjacentSent:Number(pace[2]),earlyFallbackTurn:fallback()?.advances??null, maxTimers,wakeCount,
        trace:{all:lockRows.length,known:lockRows.filter(l=>l.goal).length,exact:lockRows.filter(l=>l.goal===l.actual).length,
          wrongGravity:lockRows.filter(l=>l.goal&&l.goal!==l.actual&&l.cause==="gravity").length,
          wrongInput:lockRows.filter(l=>l.goal&&l.goal!==l.actual&&l.cause==="input").length,
          last:lockRows.at(-1),oracleStalls}};
}

// Explicitly do not ask for the next-next piece, even if an empty Hold would consume Next.
function boardView(core, board, publicNext) {
    const {maxHeight, holes, aggregateHeight} = getBoardMetrics(board);
    const spawn = core.getSpawnedPiece(core.createEmptyBoard(40,10),publicNext);
    const spawnFree = spawn ? normalizePlacement(spawn).cells.filter(c => !board[c.row]?.[c.col]).length : null;
    return {maxHeight, holes, aggregateHeight, spawnFree};
}

function findSurvivalFork(core, state, selected, candidates) {
    const publicNext = state.pieceQueue[0];
    const before = boardView(core, state.board, publicNext);
    function preview(goal) {
        const original = simulatePlacement(state.board, placementForGoal(core,state,goal));
        if (!original || original.gameOver) return null;
        return {goal:goal.key, ...boardView(core, original.boardAfter, publicNext), lines:original.linesCleared};
    }
    const selectedPose = placementForGoal(core,state,selected);
    if (!selectedPose) return null;
    const projected = simulatePlacement(state.board,selectedPose);
    if (!projected || projected.gameOver) return null;
    const original = {goal:selected.key,...boardView(core,projected.boardAfter,publicNext),lines:projected.linesCleared};
    if (original.holes < before.holes + 2 && (original.maxHeight < before.maxHeight + 2 || original.maxHeight < 12)) return null;
    // Same Hold branch: the public piece supply is identical; no future queue determines the alternative.
    const better = candidates.filter(g=>g.key!==selected.key && g.useHold===selected.useHold)
        .map(preview).filter(p => p && p.lines>=original.lines && p.maxHeight<=original.maxHeight
            && p.spawnFree>=original.spawnFree &&
            (p.holes<original.holes || (p.holes===original.holes && p.maxHeight<=original.maxHeight-2)))
        .sort((a,b)=>a.holes-b.holes || a.maxHeight-b.maxHeight || b.lines-a.lines || (a.goal<b.goal ? -1 : 1))[0];
    return better ? {turn:state.pieceIndex,goal:better.goal,originalGoal:selected.key,publicNext,before,original,better,
        boardSha:sha(JSON.stringify(state.board))} : null;
}

function placementForGoal(core, state, goal) {
    const next = goal.useHold && !state.holdUsedThisDrop ? structuredClone(state) : state;
    if (next!==state && !applyAuthoritativeInput(next,{action:"hold",pieceIndex:next.pieceIndex,tick:next.currentTick},core).holdResult) {
        return null;
    }
    return generateReachablePlacements(next.board,next.activePiece)
        .find(({placement})=>key(placement,goal.useHold)===goal.key)?.placement;
}

// Replays captured physics checks with the same elapsed clock and core. A guard is a proposal
// for an input at that instant; the core decides whether it applies or not.
function replay(core, turn, actions) {
    const state = structuredClone(turn.entry.state);
    let clock = turn.entry.lockClock;
    const agenda = turn.events.filter(e=>e.kind==="physics").map(e=>({at:e.now,due:e.due}))
        .concat(actions.map((a,index)=>({...a,index})))
        .sort((a,b)=>a.at-b.at || Number(!!a.action)-Number(!!b.action));
    const outcomes=[];
    for (const e of agenda) {
        const elapsedMs = Math.max(0,e.at-(clock??e.at));
        clock = e.at;
        const held = state.holdUsedThisDrop;
        const physics = applyAuthoritativeGravityStep(state,core,{elapsedMs,gravityDue:e.due===true});
        if (physics.placementResult) {
            return {key:key(physics.placementResult.lockedPiece,held),at:e.at,cause:"gravity",outcomes};
        }
        if (!e.action) continue;
        const input = {action:e.action,pieceIndex:state.pieceIndex,tick:state.currentTick};
        const preview = structuredClone(state);
        const applied = applyAuthoritativeInput(preview,input,core);
        if (applied.ok) Object.assign(state,preview);
        outcomes.push({index:e.index,at:e.at,ok:applied.ok});
        if (applied.ok && applied.placementResult) {
            return {key:key(applied.placementResult.lockedPiece,held),at:e.at,cause:"input",outcomes};
        }
    }
    return {key:null,at:null,cause:"unobserved_after_recorded_window",outcomes};
}

function decompose(core, turn) {
    const actions = [];
    let availableAt;
    for (const e of turn.events) {
        if (e.kind==="proposal") availableAt=e.now;
        if (e.kind==="guard") actions.push({action:e.action,at:e.now,due:e.due,ok:e.ok,availableAt});
    }
    const original=replay(core,turn,actions);
    assert.deepEqual([original.key,original.at,original.cause],[turn.lock.actual,turn.lock.at,turn.lock.cause]);
    assert.deepEqual(original.outcomes.map(o=>o.ok),actions.map(a=>a.ok));
    const hits={timing:null,button:null,both:null};
    let trials=0, unobserved=0;
    for (const [i,a] of actions.entries()) {
        const times=[...new Set([a.at,a.due,a.at-200,a.at-100,a.at-35,a.at+35,a.at+100,a.at+200])]
            .filter(at=>at>=a.availableAt && at<=turn.lock.at && at>(actions[i-1]?.at??-1) && at<(actions[i+1]?.at??Infinity));
        for(const at of times) {
            for(const action of HUMAN_IMITATION_ACTIONS) {
                const type=action===a.action ? "timing" : at===a.at ? "button" : "both";
                if (hits[type] || (at===a.at && action===a.action)) continue;
                const changed=actions.map((candidate,j)=>j===i?{action,at}:candidate);
                const r=replay(core,turn,changed);
                trials++;
                if (!r.key) unobserved++;
                if (r.key===turn.lock.goal && r.outcomes.some(o=>o.index===i && o.ok)) {
                    hits[type]={index:i,original:{action:a.action,at:a.at},action,at,lockAt:r.at};
                }
            }
        }
    }
    return {actions:actions.length, blocked:actions.filter(a=>!a.ok).length,
        maxPastDueMs:Math.max(...actions.map(a=>a.at-a.due)),
        maxAfterAvailableAndDueMs:Math.max(...actions.map(a=>a.at-Math.max(a.due,a.availableAt))),
        original:{key:original.key,at:original.at,cause:original.cause}, hits,trials,unobserved};
}

const newPins = Array.from({length:12},(_,i)=>({
    seed:"local-g-causal-heldout-dec02-v2-"+String(i+1).padStart(2,"0"),
    id:"dc021200-0000-4000-8000-"+String(i+1).padStart(12,"0"),
}));
const compact = r => ({seed:r.seed, bagSha:r.bagSha, turns:r.advancedLocks, lines:r.linesCleared,
    terminal:r.terminal, fallback:r.fallback, ...r.trace, eventCounts:r.eventCounts, inputs:r.headings,
    exactByTurn:r.lockRows.map(l=>l.goal===null?null:l.goal===l.actual)});
const mode=process.argv[2], output=process.argv[3];

function compareIndependent(baseline, candidate) {
    const a=baseline.rows.map(row=>row.g), b=candidate.rows.map(row=>row.g);
    assert.equal(a.length,newPins.length);
    assert.equal(b.length,newPins.length);
    const common={denominator:0,baseline:0,candidate:0};
    for (const [i, old] of a.entries()) {
        assert.deepEqual([old.seed,b[i].seed,b[i].bagSha],[newPins[i].seed,newPins[i].seed,old.bagSha]);
        const length=Math.min(old.exactByTurn.length,b[i].exactByTurn.length);
        for (let turn=0;turn<length;turn++) {
            if (old.exactByTurn[turn]===null || b[i].exactByTurn[turn]===null) continue;
            common.denominator++;
            common.baseline+=Number(old.exactByTurn[turn]);
            common.candidate+=Number(b[i].exactByTurn[turn]);
        }
    }
    function median(values) {
        const sorted=values.slice().sort((a,b)=>a-b);
        return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
    }
    function summarize(games) {
        const buttons=Object.fromEntries(HUMAN_IMITATION_ACTIONS.map(action=>[action,0]));
        const intervals=[];
        const sum = f=>games.reduce((total,g)=>total+f(g),0);
        for (const game of games) {
            for (const [i,input] of game.inputs.entries()) {
                buttons[input.action]++;
                if(game.inputs[i-1]?.turn===input.turn) intervals.push(input.at-game.inputs[i-1].at);
            }
        }
        return {exact:sum(g=>g.exact),known:sum(g=>g.known),all:sum(g=>g.all), turns:games.map(g=>g.turns),
            survivalMedian:median(games.map(g=>g.turns)),early:sum(g=>Number(g.turns<50)),
            endReasons:games.map(g=>g.terminal), lines:sum(g=>g.lines),
            blocked:sum(g=>g.eventCounts.blocked),cancelled:sum(g=>g.eventCounts.cancelled),
            fallback:sum(g=>Number(g.fallback!==null)),
            p50ms:median(intervals), fast:intervals.filter(ms=>ms>0&&ms<100).length,
            adjacent:intervals.length, totalInput:sum(g=>g.inputs.length),buttons};
    }
    const old=summarize(a), next=summarize(b);
    const totalVariation=HUMAN_IMITATION_ACTIONS.reduce((sum,action)=>sum+
        Math.abs(old.buttons[action]/old.totalInput-next.buttons[action]/next.totalInput),0)/2;
    const checks={
        commonTargetNonRegression:(common.candidate-common.baseline)/common.denominator>=-0.005,
        survivalNonRegression:next.survivalMedian>=old.survivalMedian-3, earlyNonRegression:next.early<=old.early,
        timingMedian:Math.abs(next.p50ms-old.p50ms)<=20, fastShare:next.fast/next.adjacent-old.fast/old.adjacent>=-0.03,
        actionMix:totalVariation<=0.04, noFallback:old.fallback===0&&next.fallback===0,
    };
    return {baseline:old,candidate:next,common,totalVariation,checks,passed:Object.values(checks).every(Boolean)};
}

async function main() {
    assert.ok(["diagnostic","development","independent","decompose","compare"].includes(mode) && output);
    const before=sha(await readFile(modelPath));assert.equal(before,HUMAN_IMITATION_MODEL_SHA256);
    if(mode==="compare"){
        const [old,next]=await Promise.all(process.argv.slice(4,6).map(path=>readFile(path,"utf8").then(JSON.parse)));
        assert.equal(old.mode,"independent"); assert.equal(next.mode,"independent");
        assert.equal(old.modelSha,before); assert.equal(next.modelSha,before);
        const result=compareIndependent(old,next);
        await writeFile(output,JSON.stringify({mode,modelSha:before,...result})+"\n",{flag:"wx"});
        return;
    }
    const [core,model]=await Promise.all([loadGameCore(),loadHumanImitationModel(modelPath,"buffer20-v1")]);
    if(mode==="decompose"){
        const original=JSON.parse(await readFile(process.argv[4],"utf8"));
        assert.equal(original.modelSha,before);
        const rows=original.rows.map(({g})=>({seed:g.seed,turn:g.firstFail.lock.index,
            ...decompose(core,g.firstFail),control:replay(core,g.firstControl,
                g.firstControl.events.filter(e=>e.kind==="guard").map(e=>({action:e.action,at:e.now}))) }));
        for(const [i,row] of rows.entries()) assert.equal(row.control.key,original.rows[i].g.firstControl.lock.actual);
        await writeFile(output,JSON.stringify({mode,modelSha:before,rows})+"\n",{flag:"wx"});
        return;
    }
    const rows=[];
    for(const pin of (mode==="independent" ? newPins : pins.slice(0,10))){
       const g=await run(core,model,pin,"G");
       const oracle=mode==="diagnostic" ? await run(core,model,pin,"P-oracle") : null;
       const alternative=oracle?.survivalFork ? await run(core,model,pin,"P-oracle",oracle.survivalFork) : null;
       if (alternative) {
           assert.ok(alternative.branchTouched);
           const fork=oracle.survivalFork.turn;
           assert.deepEqual(alternative.lockRows.slice(0,fork-1),oracle.lockRows.slice(0,fork-1));
       }
       rows.push({g:mode==="independent"?compact(g):g,oracle,alternative});
       console.log(JSON.stringify({seed:pin.seed,turns:g.advancedLocks,exact:g.trace.exact,all:g.trace.all,
           firstFail:g.firstFail?.lock.index??null,oracle:oracle?.advancedLocks??null}));
    }
    assert.equal(sha(await readFile(modelPath)),before);
    await writeFile(output,JSON.stringify({mode, modelSha:before,cap, rows})+"\n",{flag:"wx"});
}
if (require.main===module) main().catch(e=>{console.error(e.stack);process.exitCode=1;});
module.exports={run, modelPath, pins, key, sha, loadGameCore, loadHumanImitationModel, compact};

