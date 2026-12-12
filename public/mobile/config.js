// Mobile (iPhone portrait) settings. Scenario text/assets come from the Mac config;
// only timing overrides and mobile coordinates live here.
import { TIMING, DEMO_FILES, MESSAGES, FAULTS } from '../config.js';
export { DEMO_FILES, MESSAGES, FAULTS };

// Mac timing with mobile overrides: a short analysis so the first fault row lands
// ~1.6 s after the tap, then more time on every screen to read it (12/12 feedback).
//   analysis 2500→1200 · each fault stage 2000→2500
//   03-2 reaction: after row 100→300, enter 180→200, hold 1000→1200
//   03-5 wait before the dim 400→1500 · Han rise 550→650 · card move 650→750
// Tap → final landing: 15.02 s (Mac 13.02 s).
export const MOBILE_TIMING = Object.freeze({
  ...TIMING,
  analysis: 1200,
  faultStages: Object.freeze([2500, 2500, 2500, 2500]),
  // 03-2: highlighted line visible ~0.4 s, then the face slams in and holds 1.2 s.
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
  chat: { pad: 6, rowH: 36, viewportH: 108 },
  // Han Mun-cheol photos are used only as accents on mobile: one shocked face in the
  // middle (03-2, “난 진짜 아무거나 괜찮다니까?”) and the 03-6 verdict. Set show:true to
  // bring another reaction back; its slot is already laid out over the chat/verdict
  // area (y ≥ 478) so fault rows stay clear. Box = layout slot; image rotates inside it.
  // anchor:'bottom' → the image stands on the physical screen bottom (like Han in
  // 03-6), its top never above minTop (keeps the fault rows clear). slam → drops in
  // at `from`× size, overshoots and lands, then shakes the screen `shake` px for shakeMs.
  reactions: [
    { show:false, file:'12_어리둥절.png', x:118, y:494, w:262, h:236, imageW:246, imageH:216, rotate:-6 },
    { show:true, file:'11_입벌리고경악.png', anchor:'bottom', centerX:195, minTop:492, maxH:310, aspect:266/264, rotate:-4,
      slam:{ from:1.45, shake:7, shakeMs:300 } },
    { show:false, file:'14_보이는만큼걱정가득.png', x:96, y:506, w:286, h:236, imageW:272, imageH:215, rotate:-5 },
    { show:false, file:'09_백대빵아니라만대빵.png', x:8, y:540, w:374, h:186, imageW:356, imageH:157, rotate:4 },
  ],
  // stamp.png has an opaque #fee500 background, so it must sit on the yellow page, not a card.
  stamp: { x: 280, y: -3, size: 94 },
  // Final (03-6). Han's bottom is anchored to the physical screen bottom; card and
  // bubble are placed relative to Han (fractions of Han's box), like the Mac layout.
  final: {
    han: { x: -50, w: 340, h: 378 },        // 378×420 source, aspect kept
    card: { x: 168, scale: 0.609, bottomOnHan: 0.814 }, // card sits on his holding hand
    bubble: { x: 59, scale: 0.6794, tipOnHan: 0.02 },   // 471×258 bubble → 320 wide
    hanTravel: 900,
  },
  cornerTap: { size: 80, taps: 3, windowMs: 1000 },
});
