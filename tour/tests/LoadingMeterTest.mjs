import assert from 'node:assert/strict';
import {estimateLoadingTime,loadingPlan,meterFrames,meterMotion,loadingStage} from '../tools/voznja/loading-meter.js';

for(const sample of [null,[0,0],[-1,15],[20000,32000],[21000,1000],[1000,60000]]){
    const plan=loadingPlan(true,false,sample);
    let last=0;
    for(let n=0;n<1000;n++){
        const {value,limit,ms}=plan(n/1000);
        assert(value>=last&&value<limit&&limit<=1&&ms>0);
        last=value;
    }
    assert.equal(plan(1).value,1);
}
assert(loadingPlan(true,false)(.9).value<.5);
assert(loadingPlan(true,false,[30000,5000])(.9).value>.8);
assert(loadingPlan(true,true)(.9).value>.7);
const trace=[0,4000,8000,10000,16000,18000,21000,23000,31000,33000,34000,35000];
const slowGraphics=[0,4000,8000,10000,16000,18000,21000,23000,44000,46000,47000,48000];
assert.equal(estimateLoadingTime(0,0,true,false),35000);
assert.equal(estimateLoadingTime(0,0,false,false),24000);
assert(estimateLoadingTime(.7,5000,true,false)<estimateLoadingTime(.7,16000,true,false));
assert.equal(estimateLoadingTime(.7,10000,true,false,[trace]),25000);
assert(estimateLoadingTime(.7,14000,true,false,[trace])>25000);
assert.equal(estimateLoadingTime(.9,20000,true,false),estimateLoadingTime(.9,90000,true,false));
assert.equal(estimateLoadingTime(.9,23000,true,false,[trace,slowGraphics]),18500);
assert.equal(estimateLoadingTime(.98,34000,true,false,[trace]),1000);
assert.equal(estimateLoadingTime(1,35000,true,false),0);

for(const [start,limit] of [[.02,.04],[.45,.88],[.984,1],[.999,1],[.20,.205]]){
    const frames=meterFrames(start,limit);
    assert.equal(frames[0].offset,0);
    assert.equal(frames.at(-1).offset,1);
    let last=frames[0];
    for(const frame of frames){
        assert(frame.offset>=last.offset&&frame.offset<=1);
        assert(frame.fraction>=last.fraction&&frame.fraction<limit);
        assert(frame.digit>=last.digit&&frame.digit<100);
        assert(Math.abs(frame.digit-frame.fraction*100)<1.001);
        last=frame;
    }
}

// A slow graphics link and a warm reload display different percentages
// at the same milestone, but must describe the same operation.
assert.match(loadingStage(.704),/trga/);
assert.match(loadingStage(.704+.066*.78),/crkve i muzeja/);
assert.match(loadingStage(.77),/pročelja/);
assert.match(loadingStage(.83),/drveća/);
assert.match(loadingStage(.90),/3D/);
assert.match(loadingStage(.96),/kamere/);
assert.notEqual(loadingStage(.98),loadingStage(1));

// A first visit can spend seconds linking shaders while a warm visit
// crosses both checkpoints in a single frame. Neither should teleport.
for (const history of [null, [32000,30000], [33000,2700]]) {
    const plan=loadingPlan(true,false,history);
    let motion=meterMotion(.02,plan(0));
    for (const [step,elapsed] of [[.24,900],[.7,3000],[.704,0],[.77,12500],[.9,13000],[.92,50],[.96,5],[.98,2100],[1,320]]) {
        const shown=motion.at(elapsed);
        motion=meterMotion(shown,plan(step));
        assert.equal(motion.at(0),shown);
        assert.equal(motion.frames[0].fraction,shown);
        for (const [i,f] of motion.frames.entries()) {
            if (i) {
                const before=motion.frames[i-1];
                assert(f.offset>before.offset);
                assert(f.fraction>=before.fraction);
                assert(f.digit>=before.digit && f.digit<=before.digit+1);
            }
            assert(Math.abs(motion.at(f.offset*motion.duration)-f.fraction)<1e-8);
        }
        assert.equal(motion.at(1e6)===1,step===1);
    }
    assert(motion.duration<450);
}
