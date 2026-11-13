// All times in milliseconds. One virtual clock controls every visual effect.
export const TIMING = Object.freeze({
  analysis: 2500,
  faultStages: [2000, 2000, 2000, 2000],
  scroll: 320,
  highlightAfterScroll: 0,
  rowAfterHighlight: 100,
  reactionAfterRow: 100,
  reactionEnter: 180,
  reactionHold: 1000,
  reactionExit: 300,
  rowEnter: 160,
  jitterCycle: 800,
  stampDelay: 80,
  stamp: 420,
  finalWait: 400,
  dim: 220,
  hanDelay: 160,
  hanRise: 550,
  cardDelayAfterHan: 0,
  cardMove: 650,
  bubbleDelayAfterCard: 80,
  bubbleEnter: 180,
});

export const DESIGN = Object.freeze({
  width: 1470, height: 923,
  // Figma already includes the 1.5× enlargement (confirmed by Minsung).
  reactionScale: 1,
  ratioStart: { x: 517, y: 174.46 },
  ratioEnd: { x: 710, y: 551 },
  ratioWidth: 520, ratioHeight: 219,
  finalScroll: 249.68509,
  // Figma rotated bounding boxes. The image rotates inside this centered slot.
  reactions: [
    { file:'12_어리둥절.png', x:1057, y:318.92, w:426.909, h:384.190, imageW:393, imageH:345, rotate:-6 },
    { file:'11_입벌리고경악.png', x:1032.94, y:407, w:381.161, h:379.381, imageW:347, imageH:345, rotate:6 },
    { file:'14_보이는만큼걱정가득.png', x:1014, y:416, w:464.410, h:381.687, imageW:436, imageH:345, rotate:-5 },
    { file:'09_백대빵아니라만대빵.png', x:797.98, y:509, w:650.487, h:373.073, imageW:629, imageH:330, rotate:4 },
  ],
});

export const DEMO_FILES = ['01_앞부분 (IMG_0385).png', '02_뒷부분 (IMG_0387).png'];
export const MESSAGES = [
  ['L','저녁 뭐 먹을래?',118.67849], ['R','아무거나',80.67849],
  ['L','그럼 김치찌개?',114.67849], ['R','어제 먹었잖아',107.67849],
  ['L','그럼 돈까스',94.67849], ['R','돈까스는 좀 느끼할듯',143.67849],
  ['L','마라탕',70.67849], ['R','마라탕 너무 자극적이야',155.67849],
  ['L','그럼 너가 정해',110.67849], ['R','난 진짜 아무거나 괜찮다니까?',192.67849],
  ['L','아무거나가 제일 어려운 거 알지',199.67849], ['L','그냥 굶자',84.67849],
  ['R','왜 말을 그렇게 해',126.67849], ['R','메뉴 하나 정하는 거 가지고',175.67849],
  ['L','메뉴하나를 20분째 못 정하고 있잖아;;',233.67849], ['R','됐어 나 그냥 편의점 갈게',165.67849],
  ['L','편의점 가서 뭐먹을건데',155.67849], ['R','아무거나',80.67849],
];
export const FAULTS = [
  { score:'50', title:'기본과실', quote:'쌍방 언쟁' },
  { score:'+15', title:'선택권 위임 후 메뉴 거부', quote:'“어제 먹었잖아”', target:3 },
  { score:'+15', title:'대안 제시 요청에도 선택 회피', quote:'“난 진짜 아무거나 괜찮다니까?”', target:9 },
  { score:'-10', title:'식사 포기로 갈등 확대', quote:'“그냥 굶자”', target:11 },
  { score:'+10', title:'장소 변경 후 동일 답변 반복', quote:'“아무거나”', target:17 },
];
