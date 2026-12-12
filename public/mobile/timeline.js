// Same virtual-clock model as /timeline.js, parameterised by a TIMING object so the
// mobile page can use its own values without touching the Mac files.
export const clamp = (x, min=0, max=1) => Math.min(max, Math.max(min, x));
export const ease = x => { x=clamp(x); return 1-(1-x)**3; };
export const phase = (t,start,duration) => duration <= 0 ? Number(t>=start) : clamp((t-start)/duration);

export function createTimeline(T) {
  const faultStart = index => T.analysis + T.faultStages.slice(0,index).reduce((a,b)=>a+b,0);
  const revealStart = faultStart(T.faultStages.length);
  const finaleStart = revealStart + T.stampDelay + T.stamp + T.finalWait;
  const hanStart = T.hanDelay;
  const cardStart = hanStart + T.hanRise + T.cardDelayAfterHan;
  const bubbleStart = cardStart + T.cardMove + T.bubbleDelayAfterCard;
  const endTime = finaleStart + bubbleStart + T.bubbleEnter;

  function frameAt(time) {
    const t=Math.max(0,time);
    if(t<T.analysis) return { screen:'02', progress:phase(t,0,T.analysis) };
    for(let i=0;i<T.faultStages.length;i++) {
      const start=faultStart(i), age=t-start;
      if(age<T.faultStages[i]) {
        const highlight=T.scroll+T.highlightAfterScroll;
        const row=highlight+T.rowAfterHighlight;
        const reaction=row+T.reactionAfterRow;
        const fadeStart=reaction+T.reactionEnter+T.reactionHold;
        const reactionOpacity=phase(age,reaction,T.reactionEnter)*(1-phase(age,fadeStart,T.reactionExit));
        return {screen:`03-${i+1}`, index:i, age,
          scroll:ease(phase(age,0,T.scroll)), highlight:age>=highlight,
          rowCount:i+Number(age>=row), rowOpacity:phase(age,row,T.rowEnter),
          reactionOpacity, reactionPop:.9+.1*ease(phase(age,reaction,T.reactionEnter)),
          jitter:t/T.jitterCycle*Math.PI*2,
        };
      }
    }
    if(t<finaleStart) return {screen:'03-5',stamp:phase(t,revealStart+T.stampDelay,T.stamp)};
    const age=t-finaleStart;
    return {screen:'03-6', dim:phase(age,0,T.dim), han:ease(phase(age,hanStart,T.hanRise)), card:ease(phase(age,cardStart,T.cardMove)), bubble:phase(age,bubbleStart,T.bubbleEnter), finished:t>=endTime};
  }

  const SCREEN_TIMES = {
    '02':T.analysis*.625,
    ...Object.fromEntries(T.faultStages.map((duration,i)=>[`03-${i+1}`,faultStart(i)+Math.min(duration-1,T.scroll+T.highlightAfterScroll+T.rowAfterHighlight+T.reactionAfterRow+T.reactionEnter+200)])),
    '03-5':revealStart+T.stampDelay+T.stamp,
    '03-6':endTime,
  };
  return { frameAt, SCREEN_TIMES, endTime, faultStart, revealStart, finaleStart };
}
