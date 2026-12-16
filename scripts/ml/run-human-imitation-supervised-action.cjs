const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const {execFileSync} = require("node:child_process");
const audit = require("./audit-local-human-imitation-pve.cjs");
const {generateBagStream} = require("../run-placement-v4-pve-gameplay-benchmark.js");
const dist = "../../dist/server/";
const {HUMAN_IMITATION_ACTIONS: actions} = require(dist+"server/services/humanImitationModel.js");
const {applyAuthoritativeInput} = require(dist+"server/services/playerGameplayStep.js");
const {generateReachablePlacements} = require(dist+"client/game/ai/heuristic/reachablePlacementPlanner.js");
const {normalizePlacement} = require(dist+"client/game/ai/heuristic/placementGenerator.js");
const blocks = require(dist+"client/game/state/blocks.js").default;
const modelWeights = JSON.parse(fs.readFileSync(audit.modelPath)).weights.A;
const prior = "data/ml-experiments/human-imitation-k3-return-reachability/run1/report.json";
const spec = "ai-harness/ml-experiments/experiments/human-imitation-supervised-action.md";
const notebook = "scripts/ml/notebooks/human_imitation_supervised_action.ipynb";
const source = "data/datasets/human-mixed-training-ready-v1/run1/";
const output = "data/ml-experiments/human-imitation-supervised-action";
const caps = {locks:90, teacher:48, normal:[8,32], sideRun:6, externalAttack:false};
const roles = ["hard-first","hard-repeat",...caps.normal.map(n=>"scheduled-"+n)];
const budgets = {seed:8127, steps:500, batchBySource:64, humanLoss:0.75, teacherLoss:0.25, learningRate:0.0001};
const enc = JSON.stringify;
const read = f => JSON.parse(fs.readFileSync(f,"utf8"));
const sha = f => audit.sha(fs.readFileSync(f));
const save = (f,x) => fs.writeFileSync(f,enc(x)+"\n",{flag:"wx"});
const bagHash = (seed,n) => audit.sha(enc(generateBagStream(seed,n)));
const top = p => p.indexOf(Math.max(...p));
const horizontal = a => a === "move_left" || a === "move_right";
const f32 = Math.fround;

function pinnedInputs() {
    assert.equal(process.version,"v24.18.0");
    assert.equal(sha(prior),"38701f78721c04286a7c02bb074a3461f2b0fd4bbf5b1c781aff60fe0a746c6a");
    const old = read(prior);
    const files = {...old.fingerprints.dependencies,[prior]:sha(prior)};
    const sourceNames = ["manifest.json","train.jsonl","validation.jsonl"];
    const digests = ["8f37dd46a9dda9ceca553b808b74847441230a807d36e38339898c3fe44e162b",
        "7ef10a9726005f7e301c5ad3c3e565485784b6e4e0cc7d70ad1513010bdb54c3",
        "b50b9e711cc33bf55e93c27d36572c74877ee006e26eb75b10918000fe0dc684"];
    sourceNames.forEach((f,i)=>{files[source+f]=digests[i];});
    for(const [f,digest] of Object.entries(files)) assert.equal(sha(f),digest,f);
    for(const f of [spec,notebook,path.relative(process.cwd(),__filename)]) files[f]=sha(f);
    return files;
}

function pinnedCohorts() {
    const previousSeeds=new Set(), previousHashes=new Set(), previousIds=new Set();
    let reports=0;
    const emptyReports=[];
    function visit(x,k="") {
        if (typeof x==="string") {
            if(/seed/i.test(k)&&/^[a-z\d._|-]{2,180}$/i.test(x)) previousSeeds.add(x);
            if(/gameid|^id$/i.test(k)&&/^[a-f\d-]{36}$/i.test(x)) previousIds.add(x);
            if(/bag|queue|stream|pieces|prefix14/i.test(k)&&/^[a-f0-9]{64}$/.test(x)) previousHashes.add(x);
        } else if(Array.isArray(x)) for(const v of x) visit(v,k);
        else if(x&&typeof x==="object") for(const p of Object.keys(x)) visit(x[p],p);
    }
    for(const file of fs.readdirSync("data/ml-experiments",{recursive:true}).filter(f=>f.endsWith(".json") &&
        !f.startsWith("human-imitation-supervised-action/"))) {
        const location="data/ml-experiments/"+file;
        if(fs.statSync(location).size===0){emptyReports.push(file);continue;}
        visit(read(location)); reports++;
    }
    const ranges=[["local-g-survival-dec02-v1",20],["local-g-causal-heldout-dec02-v2",12],
        ["hi4-drop-gate-20261204",24],
        ...["wait-final","action-train","action-monitor","action-final","risk-train","risk-monitor","risk-final"].map(t=>["hi3-"+t,12])];
    for(const [prefix,n] of ranges)for(let i=1;i<=n;i++) previousSeeds.add(prefix+"-"+String(i).padStart(2,"0"));
    for(const old of previousSeeds) for(const n of [14,1100]) previousHashes.add(bagHash(old,n));
    const cohort={};
    for(const [name,n] of [["train",64],["monitor",16],["final",48]]) {
        cohort[name]=Array.from({length:n},(_,i)=>{
            const seed="hi4-supervised-a-v1-"+name+"-"+String(i+1).padStart(2,"0");
            const id="ad07f622-0000-4000-8000-"+audit.sha(seed).slice(0,12);
            const bagSha=bagHash(seed,1100), prefix14Sha=bagHash(seed,14);
            assert.ok(!previousSeeds.has(seed)&&!previousIds.has(id)&&!previousHashes.has(bagSha)&&!previousHashes.has(prefix14Sha),"COHORT_OVERLAP");
            previousSeeds.add(seed); previousIds.add(id); previousHashes.add(bagSha); previousHashes.add(prefix14Sha);
            return {seed,id,bagSha,prefix14Sha};
        });
    }
    return {cohort,knownReports:reports,emptyHistoricalReports:emptyReports.sort()};
}

function input(core,state,action) {
    return applyAuthoritativeInput(state,{action,pieceIndex:state.pieceIndex,tick:state.currentTick},core);
}
function landing(core,state) {
    const p=input(core,structuredClone(state),"hard_drop").placementResult?.lockedPiece;
    return p ? audit.key(p,state.holdUsedThisDrop) : null;
}
function geometry(cells) {
    const r=Math.min(...cells.map(c=>c.row)), c=Math.min(...cells.map(c=>c.col));
    return {r,c,shape:cells.map(p=>(p.row-r)*10+p.col-c).sort((a,b)=>a-b).join(",")};
}
const shapeMasks=Object.fromEntries(Object.entries(blocks).map(([name,rotations])=>[name,
    rotations.map(rot=>geometry(rot.map(([x,y])=>({row:y,col:x}))).shape)]));
function pose(e) {
    const active=e.state.activePiece;
    const cur=geometry(normalizePlacement(active).cells);
    const canonical=shapeMasks[active.pieceType].indexOf(cur.shape);
    assert.ok(canonical>=0);
    return [cur.r/39,cur.c/9,...[0,1,2,3].map(i=>Number(i===canonical)),
        ...e.goal.positions.slice().sort((a,b)=>a-b).flatMap(p=>[(Math.floor(p/10)-cur.r)/39,(p%10-cur.c)/9])].map(f32);
}
function pathButton(core,state,goal) {
    const useHold=goal.startsWith("1|");
    if(!useHold&&state.holdUsedThisDrop) return null;
    let s=state;
    if(useHold&&!state.holdUsedThisDrop){
        s=structuredClone(state);s.pieceQueue=s.pieceQueue.slice(0,1);
        const held=input(core,s,"hold").holdResult;
        if(!held||held.gameOver||s.gameOver) return null;
    }
    const first=generateReachablePlacements(s.board,s.activePiece,s.spinRotation??null)
        .find(x=>audit.key(x.placement,s.holdUsedThisDrop)===goal);
    return first ? (s===state ? first.plannedActions[0] : "hold") : null;
}

// Offline candidate inference only; record PyTorch parity before accepting trained weights.
function probability(weights,features,x) {
    const st=weights.state;
    const linear=(a,k)=>st[k+".weight"].map((row,i)=>{
        let sum=0; for(let j=0;j<row.length;j++)sum+=row[j]*a[j];
        return f32(st[k+".bias"][i]+sum);
    });
    const ctx=features.raw.map((v,i)=>f32((v-modelWeights.baseMean[i])/modelWeights.baseScale[i]));
    let h=linear(ctx.slice(422,438),"goal_init").map(v=>f32(Math.tanh(v)));
    const sig=v=>f32(1/(1+Math.exp(-v)));
    for(const seq of features.sequence){
        const ih=st["gru.weight_ih_l0"], hh=st["gru.weight_hh_l0"];
        const gi=new Array(96), gh=new Array(96);
        for(let i=0;i<96;i++){
            let si=0,sh=0;
            for(let j=0;j<11;j++)si+=ih[i][j]*seq[j];
            for(let j=0;j<32;j++)sh+=hh[i][j]*h[j];
            gi[i]=f32(st["gru.bias_ih_l0"][i]+si);gh[i]=f32(st["gru.bias_hh_l0"][i]+sh);
        }
        h=h.map((old,i)=>{
            const r=sig(f32(gi[i]+gh[i])), z=sig(f32(gi[i+32]+gh[i+32]));
            const n=f32(Math.tanh(f32(gi[i+64]+f32(r*gh[i+64]))));
            return f32(n+f32(z*f32(old-n)));
        });
    }
    const layer=linear([...ctx,...h],"head.0").map(x=>Math.max(0,x));
    const logits=linear(layer,"head.2").map((v,i)=>weights.pose ? v+weights.pose[i].reduce((s,w,j)=>s+w*x[j],0):v);
    const m=Math.max(...logits), values=logits.map(v=>Math.exp(v-m)), total=values.reduce((a,b)=>a+b,0);
    return values.map(v=>v/total);
}

const lockView = l => l ? {at:l.at, actual:l.actual, goal:l.goal, cause:l.cause, ended:l.ended, turn:l.index} : null;
const exact = (lock,goal) => lock ? lock.actual===goal : null;
const stats = (freq,k) => {freq[k]=(freq[k]??0)+1;};
function profile(r,attempts) {
    const buttons={},gaps=[], turnRows={};
    let last=null,side=0;
    for(const a of r.headings){
        const same=a.turn===last?.turn;
        if(same)gaps.push(a.at-last.at);
        side=horizontal(a.action)?(same?side:0)+1:0;
        const item=turnRows[a.turn]??={count:0,side:0};
        item.count++; item.side=Math.max(item.side,side);
        stats(buttons,a.action);last=a;
    }
    const first=r.lockRows.find(l=>l.goal!==l.actual);
    return {seed:r.seed,exact:r.trace.exact,locks:r.lockRows.length,known:r.trace.known,firstMiss:first?.index??null,
        topoutBefore50:r.finishEvents===1&&r.lockRows.length<50,terminal:r.terminal,fallback:r.fallback,
        survived90:r.advancedLocks===caps.locks,wrongGravity:r.trace.wrongGravity,
        buttons,gaps,turnRows,attempted:attempts.length,
        last:lockView(r.lockRows.at(-1))};
}

// A selected start identifies the exact proposal and entire preceding event sequence, not only the turn number.
async function replay(core,model,pin,{mode="collect",site,weights,limit=caps.locks}={}) {
    assert.ok(["collect","teacher","evaluate","game","parity"].includes(mode));
    const history=createHash("sha256"), attempts=[], starts=new Map(), found=new Set();
    let ordinal=-1, turn=null, turnStep=0, active=false, current=null, rejection=null, stop=null, fork=null;
    let parityError=0, teacherCalls=0, firstEligible=null;
    const r=await audit.run(core,model,pin,"G",null,limit,{
        retry(action){rejection=action;return false;},
        predict(e,call){
            ordinal++;
            if(turn!==e.state.pieceIndex){turn=e.state.pieceIndex;turnStep=0;}
            const n=turnStep++;
            const targeted=site?.fork.number===ordinal;
            const useCandidate=Boolean(weights&&(mode==="game"||mode==="parity"||active||targeted));
            const pendingPrefix=()=>history.copy().digest("hex");
            const mark=()=>audit.sha(enc({state:e.state,goal:e.goal,history:e.history,seed:e.seed,episode:e.episode,
                turnStep:e.turnStep,now:e.now,lockClock:e.lockClock,gravityMs:e.gravityMs,timer:e.timer,last:e.last}));
            if(targeted){
                fork={mark:mark(),prefix:pendingPrefix(),number:ordinal,turn,goal:e.goal.key};
                assert.deepEqual(fork,site.fork,"EVALUATION_FORK_DRIFT");
                active=true;
            }
            let original, raw, scores, plan, beforeFeatures, selected, x;
            rejection=null;
            const originalResult=useCandidate?call():null;
            const decide=prob=>{
                scores=useCandidate?probability(weights,originalResult.features,weights.pose?pose(e):null):prob;
                raw=actions[top(scores)];
                if(mode==="parity"){
                    parityError=Math.max(parityError,...prob.map((p,i)=>Math.abs(p-scores[i])));
                    assert.ok(parityError<0.000002,"ZERO_INIT_PROBABILITY_DRIFT");
                    scores=prob; // The unmodified serving path supplies the exact initial scores.
                }
                original=e.select(scores);
                selected=original;
                if(mode==="teacher"&&active){
                    if(attempts.length>=caps.teacher) stop="proposal_cap";
                    else if(e.goal.key!==site.fork.goal) stop="goal_changed";
                    else {
                        teacherCalls++;
                        plan=pathButton(core,e.state,site.fork.goal);
                        if(!plan) stop="no_static_path";
                        else if(plan===rejection) stop="g_retry_excluded";
                        else if(plan==="hard_drop"&&landing(core,e.state)!==site.fork.goal)stop="g_off_goal_exclusion";
                        else selected=plan;
                    }
                }
                return selected;
            };
            let result;
            if(useCandidate) {
                const choice=decide(originalResult.actionProbabilities);
                result=choice===originalResult.action?originalResult:call(()=>choice);
            } else result=call(decide);
            if(mode==="collect"){
                const tags=[];
                if(n===0&&caps.normal.includes(turn)) tags.push("scheduled-"+turn);
                if((!found.has("hard-first")||!found.has("hard-repeat")) && raw==="hard_drop" && original!=="hard_drop") {
                    const drop=landing(core,e.state);
                    if(drop&&drop!==e.goal.key){
                        if(!found.has("hard-first"))tags.push("hard-first");
                        let k=e.history.length;
                        while(k>0&&horizontal(e.history[k-1].action))k--;
                        if(!found.has("hard-repeat")&&e.history.length-k>=caps.sideRun)tags.push("hard-repeat");
                    }
                }
                if(tags.length) {
                    for(const tag of tags)found.add(tag);
                    starts.set(ordinal,{fork:{mark:mark(),prefix:pendingPrefix(),number:ordinal,turn,goal:e.goal.key},tags});
                }
            }
            if(active||mode==="collect"||mode==="parity"||mode==="game"){
                if(!stop&&mode==="teacher") {
                    assert.ok(plan&&result.features.raw.length===554);
                    x=pose(e);beforeFeatures={raw:result.features.raw,sequence:result.features.sequence,pose:x};
                }
                current={number:ordinal,turn,raw,chosen:selected,at:e.now,delay:result.delayMs,uniform:result.uniform,
                    due:null,check:null,applied:null, ...(mode==="teacher"&&!stop?{features:beforeFeatures}:{}),
                    ...(mode==="parity"?{scores}: {})};
                attempts.push(current);
                if(!firstEligible && mode==="teacher"&&!stop) firstEligible={...beforeFeatures,baselineProb:result.actionProbabilities};
            }
            return result;
        },
        trace(kind,data,frame,state){
            if(mode==="collect"||site&&!active)history.update(enc([kind,data,frame])+"\n");
            if(!current||current.turn!==(kind==="apply"?data.input.pieceIndex:frame.pieceIndex))return;
            if(kind==="scheduled")current.due=data.due;
            if(kind==="guard"){
                current.due=data.due;current.check=frame.now;
                if(mode==="teacher"&&!data.ok)stop="blocked_at_due";
            }
            if(kind==="apply"){
                current.applied={at:frame.now,ok:data.ok,expired:data.expired};
                if(mode==="teacher"&&(!data.ok||data.expired))stop=data.expired?"expired_before_apply":"rejected_at_due";
            }
            if(kind==="controller"&&mode==="teacher"&&data.outcome==="cancelled"&&!current.applied)stop="cancelled";
        },
        stop(locks){return Boolean(stop||site&&active&&locks.some(l=>l.index===site.fork.turn));},
    });
    assert.equal(r.bagSha,pin.bagSha);
    if(mode!=="teacher")assert.equal(teacherCalls,0,"TEACHER_IN_EVALUATION");
    if(mode==="collect"){
        return {sites:[...starts.values()].map(s=>({...s,
            lock:lockView(r.lockRows.find(l=>l.index===s.fork.turn)),
            trace:attempts.filter(x=>x.number>=s.fork.number&&x.turn===s.fork.turn)})),
            missing:roles.filter(k=>!found.has(k)), profile:profile(r,attempts)};
    }
    if(mode==="game")return profile(r,attempts);
    const lock=site?lockView(r.lockRows.find(l=>l.index===site.fork.turn)):null;
    if(site)assert.deepEqual(fork,site.fork);
    if(mode==="teacher"){
        const success=!stop&&exact(lock,site.fork.goal);
        const samples=success?attempts.filter(a=>a.applied?.ok&&!a.applied.expired).map(a=>({
            ...a.features,y:actions.indexOf(a.chosen),id:pin.seed+"/"+site.fork.turn,
        })):[];
        return {samples,site,lock,success:Boolean(success),outcome:success?"success":(stop??r.fallback??(lock?"wrong_lock":r.terminal)),
            trace:attempts.map(({features,...a})=>a), firstEligible};
    }
    return {lock,trace:attempts,parityError,teacherCalls, fallback:r.fallback};
}

async function internal(core,model,dir) {
    const seed="hi4-drop-gate-20261204-01", id="da041204-0000-4000-8000-000000000001";
    const pin={seed,id,bagSha:bagHash(seed,1100)};
    const g=await replay(core,model,pin,{mode:"parity",limit:8});
    const zero={state:modelWeights.state,pose:actions.map(()=>Array(14).fill(0))};
    const a=await replay(core,model,pin,{mode:"parity",weights:{state:zero.state},limit:8});
    const b=await replay(core,model,pin,{mode:"parity",weights:zero,limit:8});
    assert.deepEqual(g.trace,a.trace);assert.deepEqual(g.trace,b.trace);
    const starts=await replay(core,model,pin,{limit:12});
    let demonstration;
    for(const site of starts.sites){
        const t=await replay(core,model,pin,{mode:"teacher",site});
        if(t.success){demonstration=t;break;}
    }
    assert.ok(demonstration?.samples.length,"INTERNAL_DEMONSTRATION_MISSING");
    const f=path.join(dir,"internal-demonstration.json");
    save(f,{pin,demonstration});
    const saved=read(f);
    const repeated=await replay(core,model,saved.pin,{mode:"teacher",site:saved.demonstration.site});
    assert.deepEqual(saved.demonstration,repeated);
    const raw=demonstration.firstEligible;
    assert.ok(probability(zero,raw,raw.pose).every((p,i)=>Math.abs(p-raw.baselineProb[i])<0.000002));
    const blocksSample=normalizePlacement({pieceType:"bar",row:20,col:4,rotation:0}).cells;
    const e={state:{activePiece:{pieceType:"bar",row:20,col:4,rotation:0}},
        goal:{positions:blocksSample.map(c=>c.row*10+c.col)},future:"ignored"};
    assert.deepEqual(pose(e),pose({...e,future:"modified",result:[]}));
    assert.notDeepEqual(pose(e),pose({...e,state:{activePiece:{...e.state.activePiece,col:5}}}));
    save(path.join(dir,"internal.json"),{parity:[a.parityError,b.parityError],predictions:g.trace.length,
        replayedButtons:repeated.samples.length,goal:repeated.site.fork.goal});
}

async function main() {
    const [mode,revision]=process.argv.slice(2);
    assert.ok(["manifest","internal","teach","evaluate"].includes(mode)&&/^run[1-9][0-9]*$/.test(revision??""));
    const dir=path.join(output,revision);
    const file=n=>path.join(dir,n+".json");
    const fingerprints=pinnedInputs();
    if(mode==="manifest"){
        const pin=pinnedCohorts();
        save(file("manifest"),{...pin,fingerprints,caps,budgets,heads:["A0","A1","A2"],actions,
            head:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),node:process.version});
        return;
    }
    const m=read(file("manifest"));
    assert.deepEqual(m.fingerprints,fingerprints);
    const core=await audit.loadGameCore(),model=await audit.loadHumanImitationModel(audit.modelPath,"buffer20-v1");
    if(mode==="internal"){await internal(core,model,dir);return;}
    assert.ok(read(file("internal")).predictions>0);
    if(mode==="teach"){
        const seeds=[];
        for(const pin of m.cohort.train){
            const g=await replay(core,model,pin);
            const trials=[];
            for(const site of g.sites) trials.push(await replay(core,model,pin,{mode:"teacher",site}));
            seeds.push({seed:pin.seed,missing:g.missing,trials});
            if(seeds.length%8===0)console.log("teacher",seeds.length,"/64");
        }
        save(file("teacher"),{manifestSha:sha(file("manifest")),seeds});
    }else{
        const weights=["A1","A2"].map(name=>read(file(name)));
        assert.deepEqual(weights.map(w=>w.batchDigest),[weights[0].batchDigest,weights[0].batchDigest]);
        assert.deepEqual(weights.map(w=>w.initialDigest),[weights[0].initialDigest,weights[0].initialDigest]);
        for(const modelWeight of weights){
            assert.equal(modelWeight.manifestSha,sha(file("manifest")));
            for(const test of modelWeight.parity){
                const p=probability(modelWeight,test,test.pose);
                assert.ok(p.every((x,i)=>Math.abs(x-test.expected[i])<0.00002),"TORCH_JS_PROBABILITY_DRIFT");
            }
        }
        for(const split of ["monitor","final"]){
            const games=[];
            for(const pin of m.cohort[split]){
                const g=await replay(core,model,pin);
                const sites=[];
                for(const site of g.sites){
                    const alternatives=[];
                    for(const w of weights) alternatives.push(await replay(core,model,pin,{mode:"evaluate",site,weights:w}));
                    sites.push({site,A0:{exact:exact(site.lock,site.fork.goal),lock:site.lock,trace:site.trace},
                        ...Object.fromEntries(alternatives.map((a,i)=>["A"+(i+1),{...a,exact:exact(a.lock,site.fork.goal)}]))});
                }
                const profiles={A0:g.profile};
                if(split==="final") for(let i=0;i<weights.length;i++) profiles["A"+(i+1)]=
                    await replay(core,model,pin,{mode:"game",weights:weights[i]});
                games.push({seed:pin.seed,missing:g.missing,sites,profiles});
                if(games.length%8===0)console.log(split,games.length,"/"+m.cohort[split].length);
            }
            save(file(split),{manifestSha:sha(file("manifest")),games});
        }
    }
    assert.deepEqual(pinnedInputs(),fingerprints);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
