// Offline-only counterfactuals. All inputs still use the authoritative ticker and core.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const {execFileSync} = require("node:child_process");
const bridge = require("./audit-local-human-imitation-pve.cjs");
const {generateBagStream} = require("../run-placement-v4-pve-gameplay-benchmark.js");
const server = "../../dist/server/server/services/";
const {HUMAN_IMITATION_ACTIONS: actions,HUMAN_IMITATION_MODEL_SHA256} = require(server+"humanImitationModel.js");
const {applyAuthoritativeInput} = require(server+"playerGameplayStep.js");
const {createHumanImitationPendingInputPreflight} = require(server+"humanImitationPendingInputPreflight.js");
const {run,key,sha,modelPath,loadGameCore,loadHumanImitationModel} = bridge;
const historyPath = "data/ml-experiments/human-imitation-sequential/run2/actionFinal.json";
const resultRoot = "data/ml-experiments/human-imitation-drop-exclusion";
const horizontal = a=>a==="move_left"||a==="move_right";
const read = name=>JSON.parse(fs.readFileSync(name,"utf8"));
const hash = name=>sha(fs.readFileSync(name));
const enc = value=>JSON.stringify(value);
const put = (name,data)=>fs.writeFileSync(name,enc(data)+"\n",{flag:"wx"});
const cohort = Array.from({length:24},(_,i)=>{
    const seed="hi4-drop-gate-20261204-"+String(i+1).padStart(2,"0");
    return {seed,id:"da041204-0000-4000-8000-"+sha(seed).slice(0,12)};
});
const legacy = {seed:"hi3-action-final-03",id:"ae000000-0000-4000-8000-"+sha("action-final|2").slice(0,12)};
const clock = {lockCap:90,tickMs:100,timeCapMs:1200000,wakeCap:160000,externalAttack:false};
const bagStamp = (seed,count=1100)=>sha(enc(generateBagStream(seed,count)));

function fingerprints() {
    const names=["scripts/ml/run-human-imitation-drop-exclusion.cjs","scripts/ml/audit-local-human-imitation-pve.cjs",
        "scripts/ml/run-human-imitation-sequential.cjs","scripts/run-placement-v4-pve-gameplay-benchmark.js",
        "ai-harness/ml-experiments/experiments/human-imitation-after-hard-drop-exclusion.md",historyPath,modelPath];
    for(const dir of ["dist/server/client/game/core","dist/server/client/game/state","dist/server/client/game/ai/heuristic"]){
        names.push(...fs.readdirSync(dir).filter(n=>n.endsWith(".js")).sort().map(n=>dir+"/"+n));
    }
    for(const n of ["humanImitationLocalPve","humanImitationModel","humanImitationPendingInputPreflight",
                    "authoritativeTickerService","matchService","playerGameplayStep","gameCoreLoader","roomService"]){
        names.push("dist/server/server/services/"+n+".js");
    }
    return Object.fromEntries(names.map(n=>[path.relative(process.cwd(),n),hash(n)]));
}

function historyIndex() {
    const seeds=new Set(), hashes=new Set();
    let files=0;
    function visit(v,field="") {
        if(typeof v==="string"){
            if(/seed/i.test(field)&&/^[a-z\d._|-]{2,180}$/i.test(v))seeds.add(v);
            if(/bag|queue|stream|pieces/i.test(field)&&/^[a-f0-9]{64}$/.test(v))hashes.add(v);
        } else if(Array.isArray(v)){
            for(const i of v)visit(i,field);
        } else if(v&&typeof v==="object"){
            for(const [k,i] of Object.entries(v))visit(i,k);
        }
    }
    for(const file of fs.readdirSync("data/ml-experiments",{recursive:true}).filter(x=>
        x.endsWith(".json")&&!x.startsWith("human-imitation-drop-exclusion/"))){
        visit(read("data/ml-experiments/"+file)); files++;
    }
    // Historical reports that only store summaries still have a known deterministic cohort.
    const ranges=[["local-g-survival-dec02-v1",20],["local-g-causal-heldout-dec02-v2",12],
        ...["wait-final","action-train","action-monitor","action-final","risk-train","risk-monitor","risk-final"].map(x=>["hi3-"+x,12])];
    for(const [prefix,n] of ranges)for(let i=1;i<=n;i++)seeds.add(prefix+"-"+String(i).padStart(2,"0"));
    const prefixes=new Set([...seeds].map(s=>bagStamp(s,14)));
    const full=new Set([...seeds].map(s=>bagStamp(s)));
    return {seeds,hashes,prefixes,full,files};
}

function manifest() {
    assert.equal(process.version,"v24.18.0");
    assert.equal(hash(modelPath),HUMAN_IMITATION_MODEL_SHA256);
    const old=historyIndex();
    const pins=cohort.map(p=>({...p,bagSha:bagStamp(p.seed),prefix14Sha:bagStamp(p.seed,14)}));
    for(const field of ["id","seed","bagSha","prefix14Sha"])assert.equal(new Set(pins.map(p=>p[field])).size,24);
    for(const p of pins){
        assert.ok(!old.seeds.has(p.seed)&&!old.hashes.has(p.bagSha)&&!old.hashes.has(p.prefix14Sha));
        assert.ok(!old.prefixes.has(p.prefix14Sha)&&!old.full.has(p.bagSha));
    }
    return {head:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),node:process.version,
        clock,pins,legacy,actions,history:{files:old.files,seedValues:old.seeds.size,storedBagDigests:old.hashes.size},fingerprints:fingerprints()};
}

function project(core,state,action="hard_drop") {
    const clone=structuredClone(state);
    const result=applyAuthoritativeInput(clone,{action,pieceIndex:state.pieceIndex,tick:state.currentTick},core);
    return {ok:result.ok,reason:result.reason??null,landing:result.placementResult?
        key(result.placementResult.lockedPiece,state.holdUsedThisDrop):null};
}

async function play(core,model,pin,{target=null,arm="A",button=null,limit=90,inspectLegacy=false}={}) {
    const before=createHash("sha256");
    const frozen={main:null,repeat:null};
    let ordinal=0, latest=null, recheck=null;
    let legacyProposals=0, legacyTop=0;
    let currentWindow=null;
    const windows=new Map();
    function consider(e,result,number,projection,streak,mark,savedPrefix,original,requested,mode) {
        const stage={number,turn:e.state.pieceIndex,at:e.now,goal:e.goal.key,mark,prefix:savedPrefix,streak,
            uniform:result.uniform,original,requested,modelDelay:result.delayMs,immediate:projection,
            holdUsed:e.state.holdUsedThisDrop,recheck,group:[],state:structuredClone(e.state),
            clock:{gravityMs:e.gravityMs,lockClock:e.lockClock,last:e.last,timer:Number.isFinite(e.timer)?e.timer:null},
            history:e.history.slice()};
        const w={stage,scheduled:null,guard:null,applied:null,firstOutcome:null,goals:[e.goal.key],timeline:[],mode};
        windows.set(number,w);
        currentWindow=w;
        return w;
    }
    const r=await run(core,model,pin,"G",null,limit,{
        retry(original) {recheck=original;return false;},
        predict(e,call) {
            const number=ordinal++;
            const atTarget=target?.number===number;
            if(currentWindow&&!currentWindow.firstOutcome) currentWindow.firstOutcome="new_proposal_without_application";
            currentWindow=null;
            recheck=null;
            let original, rawTop;
            const result=call(prob=>{
                rawTop=actions[prob.indexOf(Math.max(...prob))];
                original=e.select(prob); // Do not replay the stateful selector to get an alternate T.
                return atTarget&&arm==="C"?button:original;
            });
            if(inspectLegacy&&e.state.pieceIndex===2){legacyProposals++;legacyTop+=Number(rawTop==="hard_drop");}
            const inspect=atTarget||(!target&&(!frozen.main||!frozen.repeat));
            if(!inspect||rawTop!=="hard_drop"||original==="hard_drop")return result;
            const projection=project(core,e.state);
            if(!projection.landing||projection.landing===e.goal.key)return result;
            let streak=0;
            for(let i=e.history.length-1;i>=0&&horizontal(e.history[i].action);i--)streak++;
            const main=!frozen.main, repeat=!frozen.repeat&&streak>=6;
            if(!atTarget&&!main&&!repeat)return result;
            const prefix=before.copy().digest("hex");
            const mark=sha(enc({state:e.state,goal:e.goal,history:e.history,seed:e.seed,episode:e.episode,
                turnStep:e.turnStep,now:e.now,lockClock:e.lockClock,gravityMs:e.gravityMs,timer:e.timer,last:e.last}));
            const requested=atTarget?button:original;
            const w=consider(e,result,number,projection,streak,mark,prefix,original,requested,atTarget?arm:"A");
            latest=number;
            if(!target){
                if(main){frozen.main=w;w.stage.group.push("main");}
                if(repeat){frozen.repeat=w;w.stage.group.push("repeat");}
            }
            return atTarget&&arm==="B"?{...result,action:button,actionIndex:actions.indexOf(button)}:result;
        },
        trace(kind,fields,frame,state) {
            before.update(enc([kind,fields,frame])+"\n");
            for(const w of windows.values()){
                if(w.fixed)continue;
                const st=w.stage;
                const turn=kind==="fixed"?fields.index:kind==="apply"?fields.input.pieceIndex:frame.pieceIndex;
                if(turn!==st.turn)continue;
                const sameProposal=currentWindow===w&&!w.firstOutcome;
                if(kind==="scheduled"&&sameProposal)w.scheduled=fields.due;
                if(kind==="guard"&&sameProposal&&!w.guard){
                    assert.equal(fields.action,st.requested);
                    w.guard={at:frame.now,due:fields.due,ok:fields.ok,frame,
                        stateSha:sha(enc(state)),projection:project(core,state,fields.action)};
                    if(!fields.ok)w.firstOutcome="blocked_by_core";
                }
                if(kind==="apply"&&sameProposal&&w.guard&&!w.applied){
                    assert.equal(fields.input.action,st.requested);
                    w.applied={at:frame.now,result:fields.ok?"applied":"rejected",reason:fields.reason,
                        expired:fields.expired};
                    w.firstOutcome=fields.expired?"expired_before_apply":w.applied.result;
                }
                if(kind==="controller"&&sameProposal&&fields.outcome==="cancelled")w.firstOutcome="cancelled_before_apply";
                if(kind==="target"&&w.goals.at(-1)!==fields.goal)w.goals.push(fields.goal);
                if(kind==="inference"&&w.goals.at(-1)!==fields.goal)w.goals.push(fields.goal);
                if(kind==="fixed"){
                    w.fixed={turn:fields.index,goalAtLock:fields.goal,actual:fields.actual,at:fields.at,
                        cause:fields.cause,ended:fields.ended};
                    if(!w.firstOutcome)w.firstOutcome="fixed_before_check";
                }
                if(["target","proposal","scheduled","guard","apply","fixed","controller"].includes(kind)||
                    kind==="physics"&&(fields.due||fields.result==="lock")){
                    w.timeline.push({kind,at:frame.now,pose:frame.pose,...(kind==="fixed"?w.fixed:
                        kind==="apply"?{action:fields.input.action,ok:fields.ok,expired:fields.expired}:fields)});
                }
            }
        },
        stop(locks){return Boolean(target&&latest===target.number&&locks.some(l=>l.index===target.turn));},
    });
    for(const w of windows.values()){
        w.exact=w.fixed?w.fixed.actual===w.stage.goal:null;
        w.due=w.guard?.due??w.scheduled??null;
        w.goalChanged=w.goals.some(g=>g!==w.stage.goal)||Boolean(w.fixed?.goalAtLock&&w.fixed.goalAtLock!==w.stage.goal);
        w.firstOutcome??="not_observed";
    }
    return {r,chosen:[...windows.values()],frozen,legacyProposals,legacyTop};
}

function compareSplice(base,b,c,button) {
    for(const x of [b,c]){
        assert.equal(x.stage.mark,base.stage.mark,"SPLICE_STATE_CHANGED");
        assert.equal(x.stage.prefix,base.stage.prefix,"PREFIX_EVENT_CHANGED");
        assert.equal(x.stage.uniform,base.stage.uniform,"RNG_CHANGED");
        assert.equal(x.stage.requested,button);
    }
    assert.equal(b.stage.modelDelay,base.stage.modelDelay,"BUTTON_ONLY_DELAY_CHANGED");
    assert.equal(b.due,base.due,"BUTTON_ONLY_DUE_CHANGED");
    assert.deepEqual(b.guard&&[b.guard.at,b.guard.stateSha],base.guard&&[base.guard.at,base.guard.stateSha],"BUTTON_ONLY_GUARD_CHANGED");
    if(!base.guard)assert.deepEqual(b.fixed,base.fixed,"PHYSICS_DIVERGED_BEFORE_CHECK");
    if(button===base.stage.original){
        for(const x of [b,c]){
            assert.equal(x.stage.modelDelay,base.stage.modelDelay);
            assert.equal(x.due,base.due);
            assert.deepEqual(x.guard,base.guard);
            assert.deepEqual(x.fixed,base.fixed);
            assert.deepEqual(x.timeline,base.timeline);
        }
    }
}

function armView(w) {
    const {stage,guard,applied,due,exact,goalChanged,firstOutcome,fixed,timeline}=w;
    return {button:stage.requested,proposalAt:stage.at,modelDelay:stage.modelDelay,due,guard,applied,
        outcome:firstOutcome,exact,fixed,goalChanged,timeline,fallback:w.fallback??null};
}

async function branches(core,model,pin,base,baseRun,only=actions) {
    const target=base.stage, arms={};
    for(const button of only){
        const views=[];
        for(const arm of ["B","C"]){
            const probe=await play(core,model,pin,{target,arm,button,limit:target.turn});
            assert.deepEqual(probe.r.lockRows.slice(0,target.turn-1),baseRun.lockRows.slice(0,target.turn-1));
            assert.equal(probe.chosen.length,1,"TARGET_NOT_VISITED");
            assert.ok(!["PREDICTION_FAILED","PREFLIGHT_STEP_FAILED"].includes(probe.r.fallback),"FORK_STEP_FAILED");
            probe.chosen[0].fallback=probe.r.fallback;
            views.push(probe.chosen[0]);
        }
        const [b,c]=views;
        compareSplice(base,b,c,button);
        const category=button===target.original?"baseline":
            button==="hard_drop"||button===target.recheck||button==="hold"&&target.holdUsed?"guard_bypass":"alternative";
        arms[button]={category,B:armView(b),C:armView(c)};
    }
    return arms;
}

async function fixtures(core) {
    async function clockCase({first,second,endBeforeDue=false,hold=false}) {
        let now=0, proposed=0;
        const calls=[],seenGoals=[],state={phase:"playing",pieceIndex:1,currentTick:0,
            activePiece:{pieceType:"square"},pieceQueue:["tree"],board:[[null]],pendingGarbageQueue:[]};
        const observed={gameId:"fixture",state};
        const controller=createHumanImitationPendingInputPreflight({
            gameId:"fixture",now:()=>now,timingMode:"eventDeadline",observe:()=>observed,
            predict(_s,goal){
                seenGoals.push(goal);
                const n=proposed++;
                return {action:n===0&&hold?"hold":"move_left",delayMs:(n===0?first:second)??0,goalKey:n===0?"initial":"new"};
            },
            canDispatch(_s,act,due){calls.push({act,due,at:now});return true;},
            dispatch(){if(hold&&calls.length===1){state.holdUsedThisDrop=true;return "hold_applied";}return "applied";},
            canKeepHoldGoal:()=>false,
        });
        controller.tick(); await new Promise(resolve=>setImmediate(resolve));
        now=1;
        controller.tick();
        if(first>1){now=first+1;controller.tick();}
        assert.equal(calls.length,1);
        now+=5; controller.tick(); await new Promise(resolve=>setImmediate(resolve));
        now++;
        if(endBeforeDue) state.pieceIndex++;
        controller.tick();
        if(endBeforeDue){
            assert.equal(calls.length,1); // The old proposal cannot cross the piece boundary.
        }else if(second===0){
            assert.equal(calls.length,2);
            assert.equal(calls[1].due,calls[0].at);
            assert.ok(calls[1].at>calls[1].due);
        }
        if(hold)assert.deepEqual(seenGoals,[null,null]);
        return calls;
    }
    const firstNull=await clockCase({first:null,second:0});
    const firstZero=await clockCase({first:0,second:0});
    assert.deepEqual(firstNull,firstZero);
    await clockCase({first:null,second:30,endBeforeDue:true});
    // Change the plan after Hold but still score a lock against the initial branch+cells key.
    const board=core.createEmptyBoard(40,10);
    const active=core.getSpawnedPiece(board,"square");
    const sample={phase:"playing",pieceIndex:2,currentTick:0,board,activePiece:active,pendingPiece:{...active},
        holdPieceType:"tree",holdUsedThisDrop:false,pieceQueue:["square","bar"],lockDelay:core.createLockDelay(active.row),
        pendingGarbageQueue:[]};
    const held=applyAuthoritativeInput(sample,{action:"hold",pieceIndex:2,tick:0},core);
    assert.ok(held.holdResult&&sample.holdUsedThisDrop);
    const newKey=project(core,sample).landing;
    assert.ok(newKey?.startsWith("1|tree|")&&newKey!=="0|square|38:4;38:5;39:4;39:5");
    await clockCase({first:null,second:0,hold:true});
    return {firstNullAndZero:firstNull, holdReplanned:true, expiredCancelled:true};
}

async function internal(core,model) {
    const small=await fixtures(core);
    const ref=read(historyPath).rows.find(row=>row.base.seed===legacy.seed).base;
    const original=await play(core,model,legacy,{limit:2,inspectLegacy:true});
    const applied=original.r.headings.filter(h=>h.turn===2);
    assert.equal(original.legacyProposals,75);
    assert.equal(original.legacyTop,55);
    assert.equal(applied.length,74);
    assert.ok(applied.every(h=>horizontal(h.action)));
    assert.equal(original.r.lockRows[1].goal===original.r.lockRows[1].actual,false);
    assert.equal(original.r.bagSha,ref.bagSha);
    assert.deepEqual(original.r.headings,ref.inputs.filter(h=>h.turn<=2));
    const samples=[];
    for(const w of original.chosen){
        const control=await branches(core,model,legacy,w,original.r,[w.stage.original]);
        assert.ok(Object.values(control).every(v=>v.category==="baseline"));
        samples.push({turn:w.stage.turn,proposal:w.stage.number,exact:w.exact,group:w.stage.group});
    }
    assert.ok(samples.some(x=>x.group.includes("main"))&&samples.some(x=>x.group.includes("repeat")));
    return {legacy:{seed:legacy.seed,proposals:75,appliedLateral:74,rawTopHardDrop:55,exact:false},small,
        noop:samples};
}

async function experiment(core,model,m) {
    const games=[];
    for(const [i,pin] of m.pins.entries()){
        const base=await play(core,model,pin);
        assert.equal(base.r.bagSha,pin.bagSha);
        assert.ok(base.r.advancedLocks<=m.clock.lockCap);
        const states=[];
        for(const w of base.chosen){
            const variants=await branches(core,model,pin,w,base.r);
            states.push({state:w.stage,A:armView(w),buttons:variants});
        }
        games.push({seed:pin.seed,bagSha:base.r.bagSha,turns:base.r.advancedLocks,
            terminal:base.r.terminal,fallback:base.r.fallback,states});
        console.log(`${i+1}/24 ${pin.seed}: ${states.length} state(s)`);
    }
    return games;
}

function paired(x,y) {
    return x===null||y===null?"unconfirmed":x?y?"both_success":"success_lost":y?"rescue":"both_failed";
}

function analyze(games) {
    assert.equal(games.length,24);
    function group(name) {
        const cases=games.flatMap(g=>g.states.filter(s=>!name||s.state.group.includes(name)).map(s=>({...s,seed:g.seed})));
        const occurred=new Set(cases.map(x=>x.seed)).size;
        const groups={states:cases.length,games:occurred,missing:24-occurred,success:0,failed:0,unconfirmed:0,
            anyB:0,anyBGames:0,retained:0,onlyB:0,onlyC:0,allFailed:0,diagnosticB:0,examples:{}};
        const counts={};
        for(const a of actions) counts[a]={AB:{},BC:{},category:{},BOutcome:{},COutcome:{},BGoalChanged:0,CGoalChanged:0,
            hardDrop:{BChecked:0,CChecked:0,BLandingChanged:0,CLandingChanged:0,BMatches:0,CMatches:0}};
        const add=(o,k)=>{o[k]=(o[k]??0)+1};
        const rescueGames=new Set();
        for(const {seed,state,A,buttons} of cases){
            assert.deepEqual(Object.keys(buttons),actions);
            add(groups,A.exact===null?"unconfirmed":A.exact?"success":"failed");
            for(const [a,{B,C,category}] of Object.entries(buttons)){
                const p=counts[a];
                add(p.AB,paired(A.exact,B.exact));
                add(p.BC,paired(B.exact,C.exact));
                add(p.category,category);
                add(p.BOutcome,B.outcome);add(p.COutcome,C.outcome);
                p.BGoalChanged+=Number(B.goalChanged);p.CGoalChanged+=Number(C.goalChanged);
                if(a==="hard_drop"){
                    for(const [label,arm] of [["B",B],["C",C]]){
                        const landing=arm.guard?.projection.landing;
                        if(landing){
                            p.hardDrop[label+"Checked"]++;
                            p.hardDrop[label+"LandingChanged"]+=Number(landing!==state.immediate.landing);
                            p.hardDrop[label+"Matches"]+=Number(landing===state.goal);
                        }
                    }
                }
            }
            if(A.exact!==false)continue;
            const allowed=Object.entries(buttons).filter(([,v])=>v.category==="alternative");
            const rescueB=allowed.filter(([,v])=>v.B.exact===true);
            const steady=rescueB.find(([,v])=>v.C.exact===true);
            const bOnly=rescueB.find(([,v])=>v.C.exact===false);
            const cOnly=allowed.find(([,v])=>v.B.exact===false&&v.C.exact===true);
            const example=(type,button)=>{groups.examples[type]??={seed,proposal:state.number,turn:state.turn,button}};
            if(rescueB.length){groups.anyB++;rescueGames.add(seed);}
            if(steady){groups.retained++;example("retained",steady[0]);}
            if(bOnly){groups.onlyB++;example("BOnly",bOnly[0]);}
            if(cOnly){groups.onlyC++;example("COnly",cOnly[0]);}
            if(Object.values(buttons).every(v=>v.B.exact===false&&v.C.exact===false)){
                groups.allFailed++;example("allFailed",null);
            }
            if(Object.values(buttons).some(v=>v.category==="guard_bypass"&&v.B.exact===true))groups.diagnosticB++;
        }
        groups.anyBGames=rescueGames.size;
        return {...groups,counts};
    }
    return {totalGames:games.length,main:group("main"),repeat:group("repeat"),unique:group(null)};
}

async function main() {
    const [mode,revision]=process.argv.slice(2);
    assert.match(revision??"",/^[a-z0-9][a-z0-9-]*$/);
    const dir=path.join(resultRoot,revision);
    fs.mkdirSync(dir,{recursive:true});
    const file=n=>path.join(dir,n+".json");
    if(mode==="read"){
        const report=read(file("full"));
        assert.equal(report.manifestSha,hash(file("manifest")));
        const summary=analyze(report.games);
        assert.deepEqual(summary,report.summary);
        console.log(JSON.stringify(summary,null,2));
        return;
    }
    if(mode==="manifest"){put(file("manifest"),manifest());return;}
    const m=read(file("manifest"));
    assert.deepEqual(fingerprints(),m.fingerprints,"EXPERIMENT_INPUTS_CHANGED");
    const [core,model]=await Promise.all([loadGameCore(),loadHumanImitationModel(modelPath,"buffer20-v1")]);
    if(mode==="internal") {
        put(file("internal"),{manifestSha:hash(file("manifest")),results:await internal(core,model)});
        return;
    }
    assert.equal(mode,"full");
    assert.ok(!fs.existsSync(file("full")),"FULL_ALREADY_EXISTS");
    assert.equal(read(file("internal")).manifestSha,hash(file("manifest")));
    try {
        const games=await experiment(core,model,m);
        assert.deepEqual(fingerprints(),m.fingerprints,"INPUTS_MUTATED");
        const summary=analyze(games);
        put(file("full"),{mode:"full",fitCount:0,productionIntegration:false,manifestSha:hash(file("manifest")),games,summary});
    }catch(error){
        put(file("failed-"+Date.now()),{manifestSha:hash(file("manifest")),reason:String(error.stack??error)});
        throw error;
    }
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;});
