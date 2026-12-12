// Mobile (iPhone portrait) settings. Scenario text/assets come from the Mac config;
// only timing overrides and mobile coordinates live here.
import { TIMING, DEMO_FILES, MESSAGES, FAULTS } from '../config.js';
export { DEMO_FILES, MESSAGES, FAULTS };

// Mac timing with mobile overrides (12/12 feedback): the analysis shows its three steps
// flipping 대기 → 진행 중 → 완료 one after another (the first fault row still lands
// before 3 s), then more time on every screen to read it.
//   analysis 2500→2400 · each fault stage 2000→2500
//   03-4 reaction: after row 100→300, enter 180→200, hold 1000→1200
//   03-5 wait before the dim 400→1500 · Han rise 550→650 · card move 650→750
// Tap → final landing: 16.22 s (Mac 13.02 s).
export const MOBILE_TIMING = Object.freeze({
  ...TIMING,
  analysis: 2400,
  faultStages: Object.freeze([2500, 2500, 2500, 2500]),
  // 03-4: the last “아무거나” is highlighted ~0.4 s, then the face slams in and holds 1.2 s.
  reactionAfterRow: 300, reactionEnter: 200, reactionHold: 1200,
  finalWait: 1500,
  hanRise: 650,
  cardMove: 750,
});

// Design canvas: 390×750 CSS px. It is scaled uniformly to the viewport width and
// centered in the area between the safe-area insets. In an iPhone home-screen app
// (9:19.5, e.g. 393×852 with 59/34 insets) the scale is ≈1 and it fills the frame.
export const MOBILE_DESIGN = Object.freeze({
  width: 390, height: 750,
  margin: 6, // design px kept between the safe area and the canvas
  ratio: { x: 16, y: 92, w: 358, h: 144 },
  barInner: 326, barRevealed: 0.797,
  // 사건 재연 (replay) is the big card under the ratio; 과실 산정 내역 sits below it.
  // At the verdict (03-5/03-6) the replay shrinks (.replay.revealed in styles.css) to make
  // room for the verdict card. viewportH / revealedViewportH = chat viewport height in each
  // state; the current highlighted line sits at the viewport bottom.
  chat: { pad: 6, rowH: 36, viewportH: 222, revealedViewportH: 110 },
  // 02 analysis: time fraction → progress, with a stall around 34–35% and a short one
  // around 75%. Step i is done at stepsDone[i]; it is “진행 중” from the previous one.
  analysis: {
    curve: [[0,0],[.06,.05],[.24,.31],[.27,.34],[.47,.35],[.60,.58],[.68,.71],[.71,.74],[.80,.76],[.92,1],[1,1]],
    stepsDone: [.27, .71, .92],
    steps: [
      { wait:'메시지 18개 확인', active:'메시지 18개 확인 중', done:'메시지 18개 확인' },
      { wait:'결정적 장면 찾기', active:'결정적 장면 찾는 중', done:'결정적 장면 발견' },
      { wait:'과실 산정', active:'과실 산정 중', done:'과실 산정' },
    ],
    chipPop: { from: 1.3, ms: 160 },
  },
  // reactions[i] belongs to fault stage 03-(i+1).
  // Han Mun-cheol photos are used only as accents on mobile: one shocked face at the
  // last fault (03-4, the final “아무거나”) and the 03-6 verdict. Set show:true to bring
  // another reaction back (the hidden ones keep slots from the old layout; re-check them).
  // anchor:'bottom' → the image stands on the physical screen bottom (like Han in 03-6),
  // its top never above minTop: just under the highlighted line at the bottom of the
  // replay (rotate +4 drops the right corner, which is where that right-hand bubble is).
  // slam → drops in at `from`× size, overshoots and lands, then shakes the screen.
  reactions: [
    { show:false, file:'12_어리둥절.png', x:118, y:494, w:262, h:236, imageW:246, imageH:216, rotate:-6 },
    { show:false, file:'14_보이는만큼걱정가득.png', x:96, y:506, w:286, h:236, imageW:272, imageH:215, rotate:-5 },
    { show:false, file:'09_백대빵아니라만대빵.png', x:8, y:540, w:374, h:186, imageW:356, imageH:157, rotate:4 },
    { show:true, file:'11_입벌리고경악.png', anchor:'bottom', centerX:195, minTop:498, maxH:320, aspect:266/264, rotate:4,
      slam:{ from:1.45, shake:7, shakeMs:300 } },
  ],
  // stamp.png has an opaque #fee500 background, so it must sit on the yellow page, not a card.
  stamp: { x: 280, y: -3, size: 94 },
  // Final (03-6). Han's bottom is anchored to the physical screen bottom; card and
  // bubble are placed relative to Han (fractions of Han's box), like the Mac layout.
  final: {
    han: { x: -50, w: 340, h: 378 },        // 378×420 source, aspect kept
    card: { x: 168, scale: 0.76, bottomOnHan: 0.814 },  // card sits on his holding hand; may run off the right edge
    bubble: { x: 59, scale: 0.6794, tipOnHan: 0.02 },   // 471×258 bubble → 320 wide
    hanTravel: 900,
  },
  cornerTap: { size: 80, taps: 3, windowMs: 1000 },
});
