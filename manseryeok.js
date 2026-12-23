/*!
 * manseryeok.js — 2027 한 장 운세 달력용 만세력 계산 엔진
 * ────────────────────────────────────────────────────────────────
 * · AI 호출·외부 API·네트워크 없음. 브라우저와 Node에서 그대로 도는 순수 JS.
 * · 기준: 만세력 '천을귀인' 앱과 같은 기준
 *     - 서머타임(1948~60·1987~88) 시계 보정
 *     - 진태양시(서울 동경 127.5°) 경도 보정 — 1954~1961년은 0분
 *     - 절기 시각은 태양 황경으로 직접 계산 (KST)
 *     - 조자시(23:00~23:59)는 다음 날 일주·시주
 * · 양력↔음력 변환: 대한민국 음력 데이터 표(1000~2050) 내장
 * · 일간·십성·오행 상생상극·합충으로 2027년 열두 달 흐름을 계산
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Manseryeok = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ─── 기본 상수 ──────────────────────────────────────────────
  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var STEMS_KR = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var BRANCHES_KR = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var STEM_ELEMENTS = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'];
  var BRANCH_ELEMENTS = ['水', '土', '木', '木', '土', '火', '火', '土', '金', '金', '土', '水'];
  var ELEMENTS = ['木', '火', '土', '金', '水'];
  var ELEMENT_PLAIN = { 木: '나무', 火: '불', 土: '흙', 金: '쇠', 水: '물' };

  // 십성: 0 比肩 1 劫財 2 食神 3 傷官 4 偏財 5 正財 6 偏官 7 正官 8 偏印 9 正印
  var TEN_GOD_NAMES = ['比肩', '劫財', '食神', '傷官', '偏財', '正財', '偏官', '正官', '偏印', '正印'];
  var TEN_GOD_PLAIN = ['나', '경쟁', '표현', '재능', '재물', '재물', '책임', '일', '정리', '도움'];

  // 십성별 이 달의 주제 키워드 (쉬운 우리말)
  var KEYWORDS = ['나·자립', '경쟁·지출', '활동·표현', '재능·발표', '재물·기회', '재물·저축',
    '책임·돌파', '일·명예', '정리·공부', '도움·배움'];

  // 십성 × 상태(좋은 달 / 무난한 달 / 조심할 달)별 한 줄 실행 팁 — 해요체
  var TIPS = {
    good: [
      '내 이름으로 작은 일 하나를 시작하기 좋은 달이에요.',
      '동료와 힘을 합치면 평소보다 큰 결과를 낼 수 있어요.',
      '만들고 나누는 일이 술술 풀리는 달이에요. 결과를 남겨 보세요.',
      '아이디어를 밖으로 꺼내 보여 주면 반응이 좋은 달이에요.',
      '새 일감이나 거래가 들어오기 좋은 달이에요. 기회를 놓치지 마세요.',
      '고정 수입과 저축을 다지기에 가장 좋은 달이에요.',
      '부딪혀야 풀리는 일이 생기니 정면으로 맞서 보세요.',
      '계약·시험·승진 준비에 힘을 싣기 좋은 달이에요.',
      '혼자만의 시간에 공부하거나 정리하기 좋은 달이에요.',
      '도와주는 사람과 좋은 소식이 함께 오는 달이에요. 배움을 시작해 보세요.'
    ],
    normal: [
      '남과 견주기보다 내 속도를 지키면 편안해요.',
      '큰 지출과 보증은 하루만 더 생각하고 결정해요.',
      '취미나 맛있는 한 끼로 기운을 천천히 채워 보세요.',
      '말과 글은 한 번 더 다듬어서 내놓으면 좋아요.',
      '들어온 돈은 바로 정리해 두면 흐름이 좋아져요.',
      '차곡차곡 모으는 일에 집중하면 안정적이에요.',
      '일이 많아지는 달이라 급하지 않은 일은 덜어내요.',
      '맡은 일을 차분히 해내면 인정받는 달이에요.',
      '생각이 많아지는 달이니 미뤄 둔 공부를 꺼내 보세요.',
      '주변의 조언을 한 번 더 귀담아들어요.'
    ],
    caution: [
      '고집이 세지기 쉬우니 내 말만 앞세우지 않게 살펴요.',
      '돈이 새고 사람과 부딪히기 쉬우니 지갑과 말을 함께 아껴요.',
      '하고 싶은 말이 많아지니 상대 기분을 한 번 더 살펴요.',
      '말이 앞서기 쉬우니 꼭 해야 할 말만 골라서 해요.',
      '큰돈이 오가기 쉬우니 투자와 지출은 천천히 정해요.',
      '새 일에 크게 벌이기보다 하던 일을 단단히 지켜요.',
      '압박이 세지는 달이니 무리한 일정은 미리 줄여 두세요.',
      '틀에 갇혀 답답해지지 않게 숨 쉴 틈을 남겨 두세요.',
      '머릿속이 복잡해지니 결정은 조금 천천히 내려요.',
      '도움만 기다리기보다 내가 먼저 손을 내밀면 풀려요.'
    ]
  };

  // 일간(10천간)별 타고난 기질 3줄 — 해요체
  var DAY_MASTER_TRAITS = [
    ['곧게 뻗어 올라가는 큰 나무 같은 기운이에요.', '새로운 걸 시작하고 사람들을 이끄는 데 잘 어울려요.', '한 번 정하면 고집이 세지니 남의 말도 한 번 더 들어 보세요.'],
    ['부드럽게 휘어지며 자라는 풀과 덩굴 같은 기운이에요.', '주변과 잘 어울리고 끈기 있게 이어 가는 힘이 있어요.', '마음이 오래 흔들릴 수 있으니 내 속도만 기억해요.'],
    ['밝게 비추는 해 같은 기운이에요.', '앞에서 분위기를 밝히고 사람을 끌어 모으는 데 능해요.', '에너지가 넘쳐 쓰임이 많으니 나를 채우는 시간도 챙겨요.'],
    ['따뜻하게 비추는 촛불 같은 기운이에요.', '섬세하고 분위기를 잘 읽어 사람 마음을 편하게 해 줘요.', '속에 담아 두기 쉬우니 작은 걱정도 밖으로 꺼내 보세요.'],
    ['묵직하게 자리를 지키는 산 같은 기운이에요.', '믿음직스럽고 맡은 일을 끝까지 해내는 힘이 있어요.', '변화가 생기면 답답해지니 작은 새로움을 자주 넣어 보세요.'],
    ['논밭처럼 부드럽게 품어 주는 기운이에요.', '챙기고 돌보는 데 능하고 주변 사람에게 든든해요.', '남을 챙기느라 지치지 않게 내 몫의 쉼도 챙겨요.'],
    ['단단하게 벼려 낸 쇠 같은 기운이에요.', '결단이 빠르고 일을 깔끔하게 마무리해요.', '밀어붙이기 쉬우니 말은 한 박자 부드럽게 해요.'],
    ['반짝이는 보석 같은 기운이에요.', '감각이 예민하고 작은 차이도 잘 알아채요.', '완벽해 보이려 애쓰기 쉬우니 있는 그대로도 충분해요.'],
    ['큰 강과 바다처럼 넓게 흐르는 기운이에요.', '생각이 넓고 사람을 품으며 일을 크게 굴러가게 해요.', '흐름이 자주 바뀌니 해야 할 일은 그날그날 적어 두세요.'],
    ['이슬과 빗물처럼 조용히 스며드는 기운이에요.', '섬세하고 영리해 사람 마음을 잘 읽어요.', '생각이 많은 만큼 잠을 충분히 자고 천천히 결정해요.']
  ];

  // ─── 음력 데이터 (대한민국 음력 표 · korean-lunar-calendar 데이터) ──
  var LUNAR_META = {
    BASE_YEAR: 1000,
    MIN_LUNAR: 10000101, MAX_LUNAR: 20501118,
    MIN_SOLAR: 10000213, MAX_SOLAR: 20501231,
    DAY_DIFF: 43
  };
  var SOLAR_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31, 29];
  var KOREAN_LUNAR_DATA = [
	2194016855, 2197734699, 2193886506, 2194017621, 3271595437, 2193884522, 2194016621, 2197837021, 3267626157, 2193885773,
	2197827149, 2193885990, 3271600982, 2194016981, 2193883994, 2197842298, 3267758427, 2193884315, 2197834395, 2193885771,
	3271674533, 2193884842, 2194016981, 2197852893, 3267625653, 2194016599, 2197705902, 2194017431, 3267626571, 2197759306,
	2194017705, 2197857974, 3267757677, 2193883758, 2197907758, 2193885486, 3267628182, 2197835157, 2193886538, 2197867881,
	3267627864, 2194148715, 2197918315, 2193883741, 3267627307, 2197838507, 2193885845, 2193886026, 3271696043, 2193883861,
	2197927258, 2194015419, 3267625563, 2197845303, 2193884459, 2193884821, 3271571285, 2193884842, 2198063797, 2193883765,
	3267626166, 2197850718, 2193885782, 2193886502, 3271581350, 2194017621, 2193884586, 2197822826, 3267758445, 2197861551,
	2193884317, 2193885773, 3271589165, 2193885862, 2194017109, 2197833173, 3267625818, 2194016605, 2197885299, 2193884251,
	3271596623, 2193884747, 2193885861, 2197842793, 3267757749, 2193883866, 2197826230, 2194016567, 3271476375, 2194017431,
	2193884747, 2197718698, 3267759525, 2193884596, 2198030957, 2193883822, 3267628641, 2197826862, 2193886358, 2197855565,
	2193886538, 2194017637, 2197906837, 2194015581, 3267625581, 2197826141, 2193885483, 2197858967, 3267627669, 2193886026,
	2197850970, 2194016981, 3267757403, 2197832375, 2193884247, 2193884459, 3271564587, 2193884821, 2197853997, 2193884586,
	3267758773, 2197837037, 2193884342, 2194016855, 3271504974, 2193886502, 2197929618, 2194017621, 3267626410, 2197850554,
	2194016621, 2193884334, 3271576221, 2193885773, 2193886501, 2197827365, 3267627860, 2198056297, 2193883866, 2194016605,
	3271648411, 2193884315, 2193885771, 2197834571, 3267626661, 2197863251, 2193884852, 2194016950, 3271657814, 2194016663,
	2193884311, 2197833367, 3267626315, 2197735077, 2194017701, 2193884588, 3271797429, 2193883758, 2193885486, 2197843118,
	3267628182, 2193886538, 2197827402, 2194017621, 3271603563, 2194015579, 2193883741, 2197846333, 3267627303, 2193885845,
	2197904661, 2193886026, 3267758933, 2197885653, 2194015451, 2197721694, 3267758679, 2193884459, 2197842603, 2193884821,
	3267626666, 2197830570, 2194016949, 2197861559, 3267626158, 2194016855, 2197714222, 2193886502, 3267759763, 2197837525,
	2193884586, 2194016693, 3271566701, 2193884334, 2197924429, 2193885773, 3267628326, 2197843301, 2193886034, 2194017642,
	3271567066, 2194016605, 2197931165, 2193884315, 3267627595, 2197850795, 2193884837, 2193886036, 3271576500, 2194016950,
	2194016603, 2197824823, 3267626135, 2197853775, 2193884491, 2193884837, 3271653061, 2193884588, 2194016950, 2197895278,
	3267627310, 2197867671, 2193886358, 2193886538, 3271593386, 2194017109, 2193884522, 2197969627, 3267625565, 2193885486,
	2197826859, 2193885845, 3271597389, 2193885994, 2194017109, 2197845365, 3267626202, 2194016859, 2197833047, 2193884459,
	3271674515, 2193884819, 2193884842, 2197850842, 3267758821, 2193884342, 2197834414, 2194016855, 3267626279, 2197759270,
	2194017875, 2197857995, 3267626410, 2194015661, 2197906605, 2193884334, 3267627598, 2197835085, 2193886502, 2197863763,
	3267627858, 2194017130, 2197919082, 2194015575, 3267626141, 2197903899, 2193885771, 2193885861, 3271564965, 2193886034,
	2197863258, 2194016950, 3267758427, 2197841079, 2193884311, 2193884747, 3271571275, 2193884837, 2197862067, 2193884588,
	3267758774, 2197914285, 2193884318, 2193885773, 3271581003, 2193885989, 2193886034, 2197892690, 3267758938, 2197858654,
	2194016603, 2193884315, 3271584343, 2193885771, 2193885861, 2197834661, 3267626708, 2197867222, 2194016950, 2194016567,
	2197849247, 2193884311, 2193884747, 2197706442, 3267759525, 2193884586, 2197822828, 2194016878, 3271604527, 2193885486,
	2193886358, 2197847381, 3267628362, 2194017621, 2197894485, 2193884522, 3267758701, 2197822045, 2193885483, 2197850715,
	3267627669, 2193885994, 2197904170, 2194016981, 3267626202, 2197822650, 2194016855, 2197853487, 3267626279, 2193884819,
	2197845683, 2193884842, 3267758773, 2197828981, 2193884342, 2197867111, 3267627566, 2193886486, 2197851798, 2193886538,
	3267759530, 2197837290, 2194015597, 2193884334, 3271632989, 2193885741, 2197859607, 2193885861, 3267627858, 2197847412,
	2194016986, 2194015581, 3271570747, 2193884251, 2193885739, 2197887531, 3267627685, 2197855061, 2193884850, 2194016982,
	3271644470, 2194016567, 2193884247, 2197830231, 3267626283, 2197727910, 2194017685, 2193884586, 3271654060, 2194016878,
	2193884462, 2197830830, 3267627606, 2197863723, 2193886506, 2194017621, 3271595437, 2193884522, 2194016877, 2197837149,
	3267626283, 2193885837, 2197827157, 2193885994, 3271600982, 2194016981, 2193884378, 2197842554, 3267758679, 2193884443,
	2197899799, 2193884755, 3271673513, 2193884586, 2194016949, 2197852861, 3267625654, 2194016823, 2197706030, 2193886486,
	2194017867, 2197698386, 2194017706, 2197927348, 3267757421, 2193883822, 2197846589, 2193885741, 3267628309, 2197835157,
	2193886034, 2197867369, 3267758810, 2194015581, 2197918299, 2193884251, 3267627563, 2197838507, 2193885845, 2193886034,
	3271564970, 2194016950, 2197865819, 2194015415, 3267626071, 2197845303, 2193884459, 2193884821, 3271640725, 2193884586,
	2197867189, 2194016878, 3267626158, 2197850718, 2193885782, 2193886506, 3271585450, 2194017621, 2193884522, 2197891418,
	3267758429, 2197861551, 2193884315, 2193885773, 3271589165, 2193885994, 2194017109, 2197833173, 3267625690, 2194016603,
	2197885271, 2193884315, 3271596623, 2193884747, 2193884841, 2197842666, 3267757749, 2193883830, 2197826222, 2194016567,
	3271537814, 2193886358, 2194017867, 2197714610, 3267759530, 2194015661, 2197828461, 2193883758, 3267627310, 2197826861,
	2193886357, 2197855565, 3267627850, 2194017129, 2197906778, 2194015579, 3267625565, 2197826139, 2193885483, 2197858967,
	3267626645, 2193885002, 2197850970, 2194016950, 3267757371, 2197832375, 2193883735, 2193884459, 3271564587, 2193884821,
	2197853869, 2193884586, 3267758773, 2197837037, 2193884334, 2194016855, 3271504974, 2193886506, 2197929364, 2194017109,
	2193884522, 2197846394, 2194016605, 2193884334, 3271576219, 2193885773, 2193886501, 2197887658, 3267758933, 2197853549,
	2193883866, 2194016603, 3271578807, 2193884311, 2193885771, 2197834571, 3267626665, 2197867221, 2194015669, 2193883830,
	3271592286, 2194016559, 2193884311, 2197702294, 3267628362, 2197868197, 2194017641, 2194015597, 3271664309, 2193883758,
	2193885486, 2197843117, 3267628181, 2193886538, 2197827402, 2194017113, 3271607661, 2194015579, 2193883741, 2197846331,
	3267627307, 2193885845, 2197904149, 2193884874, 3267758805, 2197885622, 2194015419, 2197852767, 3267625559, 2193884459,
	2197711530, 2194017941, 3267626666, 2197830570, 2194016949, 2197861559, 3267626158, 2194016855, 2197714221, 2193886502,
	3267759509, 2197837269, 2193884522, 2194016621, 3271566685, 2193884334, 2197858895, 2193885773, 3267628325, 2197843305,
	2194017109, 2193883994, 3271568058, 2194016603, 2197931163, 2193884311, 3267627595, 2197850923, 2193884837, 2193884884,
	3271772853, 2193883830, 2194016567, 2197824815, 3267626135, 2197722702, 2193886538, 2194017957, 3271648937, 2194015597,
	2193883830, 2197895262, 3267627310, 2197863575, 2193885845, 2193886538, 3271593386, 2194017101, 2194015595, 2197832411,
	3267625565, 2193885485, 2197826859, 2193885845, 3271596877, 2193884842, 2194016981, 2197841269, 3267757243, 2193883739,
	2197894231, 2193884459, 3271539348, 2194017941, 2193884842, 2197850842, 3267758517, 2193884342, 2197834414, 2194016847,
	3267495206, 2197892390, 2194017621, 2197923241, 3267626346, 2194016621, 2197906589, 2193884318, 3267627597, 2197835085,
	2193886501, 2197863763, 3267627860, 2194017114, 2197915994, 2194016603, 3267626139, 2197834391, 2193885771, 2193885861,
	3271564965, 2193884884, 2197994203, 2193883830, 3267758391, 2197841071, 2193884311, 2193884747, 3271440202, 2194017701,
	2197862069, 2194015597, 3267625646, 2197846334, 2193885486, 2193886358, 3271646485, 2193886538, 2194017701, 2197894485,
	3267626346, 2197846650, 2194016861, 2193885485, 3271584427, 2193885845, 2193886026, 2197834666, 3267758805, 2193884506,
	2197891258, 2194016859, 3271587127, 2193884459, 2193884819, 2197903125, 3267626666, 2194016981, 2197829045, 2193884342,
	3271592542, 2193885774, 2193886502, 2197843622, 3267628370, 2194017706, 2197898858, 2194015597, 3267626158, 2197830301,
	2193885773, 2197847339, 3267627813, 2193886546, 2197904724, 2194017114, 3267757405, 2197828955, 2193884315, 2197845591,
	2193885771, 2193885861, 2197842789, 2193884882, 3267758810, 2197833142, 2194016567, 2193884311, 3271571095, 2193884749,
	2197714602, 2194017701, 3267626410, 2197838572, 2194016942, 2193885486, 3271572782, 2193886358, 2197916997, 2193886538,
	3267759445, 2197906837, 2193884522, 2194016877, 3271574877, 2193884461, 2193885845, 2197896341, 3267627850, 2197912394,
	2194016981, 2193884506, 3271645754, 2194016859, 2193884459, 2197899799, 3267626643, 2197853867, 2193884842, 2194016949,
	3271582965, 2193884342, 2194016855, 2197701934, 3267628310, 2194017939, 2197698386, 2194017706, 3271652778, 2194015597,
	2193884334, 2197903901, 3267627565, 2193886485, 2197835173, 2193886034, 3271597418, 2194016986, 2194015581, 2197906075,
	3267626075, 2193885739, 2197838635, 2193885845, 3267627858, 2197891762, 2194016982, 2197910870, 3267757367, 2193884247,
	2197837399, 2193884459, 3267626645, 2197829525, 2193884586, 2197858998, 3267758701, 2193884334, 2197842542, 2193885782,
	3267628330, 2197839530, 2194017621, 2193884586, 3271572330, 2194016877, 2197845181, 2193884331, 3267627661, 2197839189,
	2193885994, 2194017109, 3271574997, 2193884378, 2194016605, 2197824855, 3267626139, 2197842583, 2193884747, 2193884841,
	2197834666, 2194015925, 2193883834, 2197826230, 3267758391, 2197710126, 2193886486, 2194017867, 3271448274, 2194017705,
	2194015669, 2197828461, 3267625646, 2193885742, 2197827117, 2193886357, 3271585109, 2193886034, 2194017129, 2197833178,
	3267757405, 2193883741, 2197830235, 2193885739, 3271654027, 2193885845, 2193886026, 2197904170, 3267758805, 2194015579,
	2197832375, 2193883735, 3271595311, 2193884459, 2193884821, 2197841621, 3267626410, 2194016949, 2197833069, 2193884334,
	3267758679, 2197763158, 2193886506, 2197913226, 3267759445, 2193884586, 2197838554, 2194016605, 3267626158, 2197834411,
	2193885773, 2197851435, 3267627817, 2194017109, 2197845365, 2193883866, 3267758429, 2197837015, 2193884315, 2193885771,
	3271637579, 2193884841, 2197850841, 2194015925, 3267625654, 2197903670, 2194016567, 2193884311, 3271444118, 2193886794,
	2197860006, 2194017705, 3267757485, 2197906093, 2193883822, 2193885486, 3271580845, 2193886357, 2193886538, 2197896522,
	3267758953, 2197845370, 2194015579, 2193883741, 3271579995, 2193885483, 2193885845, 2197835157, 3267627850, 2194017109,
	2197825237, 2194015579, 3271582327, 2193883735, 2193884459, 2197707434, 3267759765, 2193884842, 2197830570, 2194016949,
	2197849277, 2193884334, 2194016855, 2197706061, 3267628326, 2194017685, 2197898837, 2193884522, 3267758509, 2197824861,
	2193884334, 2197842523, 3267627597, 2193886501, 2197839273, 2194017109, 3267626346, 2197826266, 2194016605, 2197845179,
	3267626139, 2193885771, 2197838667, 2193884841, 3267627732, 2197965749, 2193883830, 2194016603, 3271566647, 2193884311,
	2197710422, 2193886794, 3267759781, 2197903017, 2194015669, 2193883830, 3271637166, 2193885486, 2197912717, 2193886357,
	3267628362, 2197908874, 2194017129, 2194015597, 3271639643, 2193883741, 2193885485, 2197826859, 3267627669, 2197847381,
	2193886026, 2194017109, 3271644501, 2194015451, 2193883739, 2197895255, 3267626283, 2197850779, 2193884821, 2193884842,
	3271584490, 2194016949, 2193884342, 2197834414, 3267758679, 2193884455, 2197698342, 2194017685, 3271587509, 2193884522,
	2194016685, 2197837021, 3267626158, 2193885774, 2197835085, 2193886501, 3271593305, 2193886036, 2194017642, 2197907802,
	3267758427, 2193884315, 2197834395, 2193885771, 3271600935, 2193884837, 2193884884, 2197973877, 3267625654, 2194016603,
	2197836983, 2193884311, 3267626571, 2197698378, 2194017957, 2197849817, 3267757485, 2193883830, 2197838190, 2193885486,
	3267628182, 2197835413, 2193886538, 2194017701, 3271567189, 2193884524, 2197977787, 2193883741, 3267627309, 2197839019,
	2193885845, 2193886026, 3271637834, 2194017109, 2197853533, 2193884346, 3267758683, 2197837143, 2193884459, 2193885845,
	3271576469, 2193884842, 2194016981, 2197825205, 3267626166, 2197842542, 2194016855, 2193884455, 3271448230, 2194017683,
	2193884586, 2197830506, 3267758445, 2197861551, 2193884334, 2193885773, 3271650573, 2193886501, 2193886546, 2197839316,
	3267758954, 2194016621, 2197824859, 2193884315, 3271588439, 2193885771, 2193885989, 2197904165, 3267626708, 2194016986,
	2197895350
  ];

  var lunarYearCache = {};
  var solarYearCache = {};

  function lunarData(year) {
    var i = year - LUNAR_META.BASE_YEAR;
    return (i >= 0 && i < KOREAN_LUNAR_DATA.length) ? KOREAN_LUNAR_DATA[i] : 0;
  }
  function lunarIntercalationMonth(year) { return (lunarData(year) >> 12) & 15; }
  function lunarYearDays(year) { return (lunarData(year) >> 17) & 511; }
  function lunarMonthDays(year, month, isIntercalation) {
    var d = lunarData(year);
    var big = (isIntercalation && lunarIntercalationMonth(year) === month)
      ? ((d >> 16) & 1) > 0
      : ((d >> (12 - month)) & 1) > 0;
    return big ? 30 : 29;
  }
  function accumulateYearDays(year, cache, perYear) {
    if (Object.prototype.hasOwnProperty.call(cache, year)) return cache[year];
    var prev = cache[year - 1];
    var days = 0;
    if (prev !== undefined && year > LUNAR_META.BASE_YEAR) days = prev + perYear(year);
    else {
      for (var y = LUNAR_META.BASE_YEAR; y < year + 1; y++) days += perYear(y);
    }
    cache[year] = days;
    return days;
  }
  function lunarDaysBeforeYear(year) {
    return accumulateYearDays(year, lunarYearCache, lunarYearDays);
  }
  function lunarDaysBeforeMonth(year, month, isIntercalation) {
    var days = 0;
    if (year >= LUNAR_META.BASE_YEAR && month > 0) {
      for (var baseMonth = 1; baseMonth < month + 1; baseMonth++) days += lunarMonthDays(year, baseMonth, false);
      if (isIntercalation) {
        var im = lunarIntercalationMonth(year);
        if (im > 0 && im < month + 1) days += lunarMonthDays(year, im, true);
      }
    }
    return days;
  }
  function lunarAbsDays(year, month, day, isIntercalation) {
    var days = lunarDaysBeforeYear(year - 1) + lunarDaysBeforeMonth(year, month - 1, true) + day;
    if (isIntercalation && lunarIntercalationMonth(year) === month) days += lunarMonthDays(year, month, false);
    return days;
  }
  function isSolarLeapByData(year) { return ((lunarData(year) >> 30) & 1) > 0; }
  function solarYearDays(year) { return isSolarLeapByData(year) ? 366 : 365; }
  function solarMonthDays(year, month) {
    if (month === 2 && isSolarLeapByData(year)) return 29;
    return SOLAR_DAYS[month - 1];
  }
  function solarDaysBeforeYear(year) {
    return accumulateYearDays(year, solarYearCache, solarYearDays);
  }
  function solarDaysBeforeMonth(year, month) {
    var days = 0;
    for (var baseMonth = 1; baseMonth < month + 1; baseMonth++) days += solarMonthDays(year, baseMonth);
    return days;
  }
  function solarAbsDays(year, month, day) {
    return solarDaysBeforeYear(year - 1) + solarDaysBeforeMonth(year, month - 1) + day - LUNAR_META.DAY_DIFF;
  }

  function isValidSolar(year, month, day) {
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
    var v = year * 10000 + month * 100 + day;
    if (v < LUNAR_META.MIN_SOLAR || v > LUNAR_META.MAX_SOLAR) return false;
    if (month < 1 || month > 12 || day < 1) return false;
    return day <= solarMonthDays(year, month);
  }
  function isValidLunar(year, month, day, isIntercalation) {
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
    var v = year * 10000 + month * 100 + day;
    if (v < LUNAR_META.MIN_LUNAR || v > LUNAR_META.MAX_LUNAR) return false;
    if (month < 1 || month > 12 || day < 1) return false;
    if (isIntercalation && lunarIntercalationMonth(year) !== month) return false;
    return day <= lunarMonthDays(year, month, isIntercalation);
  }

  /** 양력 → 음력 */
  function solarToLunar(year, month, day) {
    if (!isValidSolar(year, month, day)) throw new Error('양력 날짜가 올바르지 않아요. (1000~2050년 범위)');
    var absDays = solarAbsDays(year, month, day);
    var lunarYear = absDays >= lunarAbsDays(year, 1, 1, false) ? year : year - 1;
    var lunarMonth = 0, lunarDay = 0, isInter = false;
    for (var m = 12; m > 0; m--) {
      if (absDays >= lunarAbsDays(lunarYear, m, 1, false)) {
        lunarMonth = m;
        if (lunarIntercalationMonth(lunarYear) === m) isInter = absDays >= lunarAbsDays(lunarYear, m, 1, true);
        lunarDay = absDays - lunarAbsDays(lunarYear, lunarMonth, 1, isInter) + 1;
        break;
      }
    }
    return { year: lunarYear, month: lunarMonth, day: lunarDay, isLeapMonth: isInter };
  }

  /** 음력 → 양력 */
  function lunarToSolar(year, month, day, isIntercalation) {
    if (!isValidLunar(year, month, day, isIntercalation)) throw new Error('음력 날짜가 올바르지 않아요. 윤달 여부와 날짜를 확인해 주세요.');
    var absDays = lunarAbsDays(year, month, day, isIntercalation);
    var solarYear = absDays < solarAbsDays(year + 1, 1, 1) ? year : year + 1;
    var solarMonth = 0, solarDay = 0;
    for (var m = 12; m > 0; m--) {
      var monthStart = solarAbsDays(solarYear, m, 1);
      if (absDays >= monthStart) {
        solarMonth = m;
        solarDay = absDays - monthStart + 1;
        break;
      }
    }
    return { year: solarYear, month: solarMonth, day: solarDay };
  }

  /** UI용: 그 달의 날짜 수 (음력 윤달이 없는 달이면 0) */
  function getMonthDayCount(calendarType, year, month, isLeap) {
    if (calendarType === 'lunar') {
      if (isLeap && lunarIntercalationMonth(year) !== month) return 0;
      return lunarMonthDays(year, month, Boolean(isLeap));
    }
    return solarMonthDays(year, month);
  }
  function getLunarLeapMonth(year) { return lunarIntercalationMonth(year); }

  // ─── 천문 계산 (절기) ────────────────────────────────────────
  function toRad(d) { return (d * Math.PI) / 180; }
  function norm360(d) { return ((d % 360) + 360) % 360; }

  function sunApparentLongitude(jd) {
    var T = (jd - 2451545.0) / 36525.0;
    var L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
    var M = norm360(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
    var Mr = toRad(M);
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mr) +
      (0.019993 - 0.000101 * T) * Math.sin(2 * Mr) + 0.000289 * Math.sin(3 * Mr);
    var trueLon = L0 + C;
    var omega = toRad(125.04 - 1934.136 * T);
    return norm360(trueLon - 0.00569 - 0.00478 * Math.sin(omega));
  }

  function dateToJD(year, month, day, hourUT, minuteUT) {
    hourUT = hourUT || 0; minuteUT = minuteUT || 0;
    var y = year, m = month;
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100);
    var B = 2 - A + Math.floor(A / 4);
    var dayFrac = day + (hourUT + minuteUT / 60) / 24;
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + dayFrac + B - 1524.5;
  }

  function jdToDate(jd) {
    var z = Math.floor(jd + 0.5);
    var f = jd + 0.5 - z;
    var a = z;
    if (z >= 2299161) {
      var alpha = Math.floor((z - 1867216.25) / 36524.25);
      a = z + 1 + alpha - Math.floor(alpha / 4);
    }
    var b = a + 1524;
    var c = Math.floor((b - 122.1) / 365.25);
    var d = Math.floor(365.25 * c);
    var e = Math.floor((b - d) / 30.6001);
    var dayFloat = b - d - Math.floor(30.6001 * e) + f;
    var month = e < 14 ? e - 1 : e - 13;
    var year = month > 2 ? c - 4716 : c - 4715;
    var day = Math.floor(dayFloat);
    var frac = dayFloat - day;
    var totalMin = Math.round(frac * 1440);
    var hour = Math.floor(totalMin / 60);
    var minute = totalMin % 60;
    if (hour >= 24) { hour = 0; }
    return { year: year, month: month, day: day, hour: hour, minute: minute };
  }

  function angleDiff(target, current) {
    var d = norm360(target - current);
    if (d > 180) d -= 360;
    return d;
  }

  // 12절기 — 입춘(315°)부터 한 달씩
  var JEOLGI_DEFS = [
    { monthOrder: 11, branchIdx: 1, lon: 285, approxMonth: 1, approxDay: 6, name: '소한' },
    { monthOrder: 0, branchIdx: 2, lon: 315, approxMonth: 2, approxDay: 4, name: '입춘' },
    { monthOrder: 1, branchIdx: 3, lon: 345, approxMonth: 3, approxDay: 6, name: '경칩' },
    { monthOrder: 2, branchIdx: 4, lon: 15, approxMonth: 4, approxDay: 5, name: '청명' },
    { monthOrder: 3, branchIdx: 5, lon: 45, approxMonth: 5, approxDay: 6, name: '입하' },
    { monthOrder: 4, branchIdx: 6, lon: 75, approxMonth: 6, approxDay: 6, name: '망종' },
    { monthOrder: 5, branchIdx: 7, lon: 105, approxMonth: 7, approxDay: 7, name: '소서' },
    { monthOrder: 6, branchIdx: 8, lon: 135, approxMonth: 8, approxDay: 8, name: '입추' },
    { monthOrder: 7, branchIdx: 9, lon: 165, approxMonth: 9, approxDay: 8, name: '백로' },
    { monthOrder: 8, branchIdx: 10, lon: 195, approxMonth: 10, approxDay: 8, name: '한로' },
    { monthOrder: 9, branchIdx: 11, lon: 225, approxMonth: 11, approxDay: 7, name: '입동' },
    { monthOrder: 10, branchIdx: 0, lon: 255, approxMonth: 12, approxDay: 7, name: '대설' }
  ];

  function findJeolgiJD(year, lon, approxMonth, approxDay) {
    var jd = dateToJD(year, approxMonth, approxDay, 0, 0);
    for (var i = 0; i < 6; i++) {
      var cur = sunApparentLongitude(jd);
      var diff = angleDiff(lon, cur);
      jd += diff / 0.985647;
    }
    return jd;
  }

  /** 해당 연도 전후 1년씩 3년치 절기 타임라인 (KST 기준) */
  function getJeolgiTimeline(year) {
    var pts = [];
    var years = [year - 1, year, year + 1];
    for (var yi = 0; yi < years.length; yi++) {
      var y = years[yi];
      for (var i = 0; i < JEOLGI_DEFS.length; i++) {
        var def = JEOLGI_DEFS[i];
        var jdUT = findJeolgiJD(y, def.lon, def.approxMonth, def.approxDay);
        var jdKST = jdUT + 9 / 24;
        var sajuYear = def.approxMonth === 1 ? y - 1 : y;
        var dt = jdToDate(jdKST);
        pts.push({
          jdKST: jdKST, sajuYear: sajuYear, monthOrder: def.monthOrder,
          branchIdx: def.branchIdx, name: def.name,
          year: dt.year, month: dt.month, day: dt.day, hour: dt.hour, minute: dt.minute,
          dateText: dt.month + '.' + dt.day
        });
      }
    }
    pts.sort(function (a, b) { return a.jdKST - b.jdKST; });
    return pts;
  }

  // ─── 한국 표준시 보정 ────────────────────────────────────────
  var KOREA_DST_PERIODS = [
    [19480601, 19480913, 1, 0], [19490403, 19490911, 1, 0], [19500401, 19500910, 1, 0],
    [19510506, 19510909, 1, 0], [19550505, 19550909, 1, 0], [19560520, 19560930, 1, 0],
    [19570505, 19570922, 1, 0], [19580504, 19580921, 1, 0], [19590503, 19590920, 1, 0],
    [19600501, 19600913, 1, 24], [19870510, 19871011, 3, 3], [19880508, 19881009, 3, 3]
  ];
  function ymdKey(y, m, d) { return y * 10000 + m * 100 + d; }
  function isKoreanDst(y, m, d, hour, minute) {
    hour = hour || 12; minute = minute || 0;
    var key = ymdKey(y, m, d);
    if (key < 19480601 || key > 19881009) return false;
    var hhmm = hour * 60 + minute;
    for (var i = 0; i < KOREA_DST_PERIODS.length; i++) {
      var p = KOREA_DST_PERIODS[i];
      if (key < p[0] || key > p[1]) continue;
      if (key === p[0]) return hhmm >= p[2] * 60;
      if (key === p[1]) return p[3] >= 24 ? true : hhmm < p[3] * 60;
      return true;
    }
    return false;
  }
  function koreaMeridianOffsetMinutes(y, m, d) {
    var key = ymdKey(y, m, d);
    if (key < 19120101) return 0;
    if (key < 19540321) return -30;
    if (key < 19610810) return 0;
    return -30;
  }

  // ─── 사주 네 기둥 ───────────────────────────────────────────
  /**
   * @param {object} input { year, month, day, hour, minute, calendarType:'solar'|'lunar', isLeapMonth, applySolarTimeOffset, unknownTime }
   */
  function calculatePillars(input) {
    var calendarType = input.calendarType || 'solar';
    var applySolar = input.applySolarTimeOffset !== false;
    var unknownTime = Boolean(input.unknownTime);
    var inYear = Number(input.year), inMonth = Number(input.month), inDay = Number(input.day);
    var inHour = Number(input.hour || 0), inMin = Number(input.minute || 0);

    var solarY = inYear, solarM = inMonth, solarD = inDay;
    var lunarY = inYear, lunarM = inMonth, lunarD = inDay, lunarLeap = Boolean(input.isLeapMonth);

    if (calendarType === 'lunar') {
      var sol = lunarToSolar(inYear, inMonth, inDay, Boolean(input.isLeapMonth));
      solarY = sol.year; solarM = sol.month; solarD = sol.day;
    } else {
      var lun = solarToLunar(inYear, inMonth, inDay);
      lunarY = lun.year; lunarM = lun.month; lunarD = lun.day; lunarLeap = lun.isLeapMonth;
    }

    // 1) 표준시 보정
    var dstApplied = !unknownTime && isKoreanDst(solarY, solarM, solarD, inHour, inMin);
    var meridianMin = koreaMeridianOffsetMinutes(solarY, solarM, solarD);
    var solarTimeApplied = !unknownTime && applySolar && meridianMin !== 0;
    var correctionMin = (dstApplied ? -60 : 0) + (solarTimeApplied ? meridianMin : 0);

    var totalMin = unknownTime ? 12 * 60 : inHour * 60 + inMin + correctionMin;
    var dayShift = 0;
    while (totalMin < 0) { totalMin += 1440; dayShift -= 1; }
    while (totalMin >= 1440) { totalMin -= 1440; dayShift += 1; }
    var adjY = solarY, adjM = solarM, adjD = solarD;
    if (dayShift !== 0) {
      var shifted = new Date(Date.UTC(solarY, solarM - 1, solarD + dayShift));
      adjY = shifted.getUTCFullYear(); adjM = shifted.getUTCMonth() + 1; adjD = shifted.getUTCDate();
    }
    var adjHour = Math.floor(totalMin / 60);
    var adjMin = totalMin % 60;

    // 2) 절기 타임라인 → 연주·월주
    var pts = getJeolgiTimeline(solarY);
    var birthJD = dateToJD(adjY, adjM, adjD, adjHour, adjMin);
    var idx = 0;
    for (var i = 0; i < pts.length; i++) {
      if (birthJD >= pts[i].jdKST) idx = i; else break;
    }
    var active = pts[idx];
    var sajuYear = active.sajuYear;
    var yearStemIdx = (((sajuYear - 4) % 10) + 10) % 10;
    var yearBranchIdx = (((sajuYear - 4) % 12) + 12) % 12;

    // 오호둔(五虎遁)
    var firstMonthStemIdx = ((yearStemIdx % 5) * 2 + 2) % 10;
    var monthStemIdx = (firstMonthStemIdx + active.monthOrder) % 10;
    var monthBranchIdx = active.branchIdx;

    // 3) 일주 — 조자시(23:00~23:59)는 다음 날
    var baseJDN = Math.floor(dateToJD(adjY, adjM, adjD, 12, 0) + 0.5);
    if (!unknownTime && adjHour >= 23) baseJDN += 1;
    var dayIdx60 = (((baseJDN + 49) % 60) + 60) % 60;
    var dayStemIdx = dayIdx60 % 10;
    var dayBranchIdx = dayIdx60 % 12;

    // 4) 시주 — 오서둔(五鼠遁)
    var hourStemIdx = -1, hourBranchIdx = -1;
    if (!unknownTime) {
      hourBranchIdx = Math.floor(((totalMin + 60) % 1440) / 120);
      var firstHourStemIdx = (dayStemIdx % 5) * 2;
      hourStemIdx = (firstHourStemIdx + hourBranchIdx) % 10;
    }

    var adjustedTime = unknownTime
      ? '시간 모름'
      : pad2(adjHour) + ':' + pad2(adjMin) +
        (solarTimeApplied ? ' (진태양시 보정)' : '') + (dstApplied ? ' · 서머타임 -1시간' : '');

    var yearGZ = STEMS[yearStemIdx] + BRANCHES[yearBranchIdx];
    var monthGZ = STEMS[monthStemIdx] + BRANCHES[monthBranchIdx];
    var dayGZ = STEMS[dayStemIdx] + BRANCHES[dayBranchIdx];
    var hourGZ = hourStemIdx >= 0 ? STEMS[hourStemIdx] + BRANCHES[hourBranchIdx] : '';

    var natalStemIdxs = [yearStemIdx, monthStemIdx, dayStemIdx];
    var natalBranchIdxs = [yearBranchIdx, monthBranchIdx, dayBranchIdx];
    if (!unknownTime) { natalStemIdxs.push(hourStemIdx); natalBranchIdxs.push(hourBranchIdx); }

    return {
      input: {
        calendarType: calendarType, isLeapMonth: Boolean(input.isLeapMonth),
        applySolarTimeOffset: applySolar, unknownTime: unknownTime
      },
      year: yearGZ, month: monthGZ, day: dayGZ, hour: hourGZ,
      yearHangul: STEMS_KR[yearStemIdx] + BRANCHES_KR[yearBranchIdx],
      monthHangul: STEMS_KR[monthStemIdx] + BRANCHES_KR[monthBranchIdx],
      dayHangul: STEMS_KR[dayStemIdx] + BRANCHES_KR[dayBranchIdx],
      hourHangul: hourStemIdx >= 0 ? STEMS_KR[hourStemIdx] + BRANCHES_KR[hourBranchIdx] : '',
      yearStemIdx: yearStemIdx, yearBranchIdx: yearBranchIdx,
      monthStemIdx: monthStemIdx, monthBranchIdx: monthBranchIdx,
      dayStemIdx: dayStemIdx, dayBranchIdx: dayBranchIdx,
      hourStemIdx: hourStemIdx, hourBranchIdx: hourBranchIdx,
      dayMaster: STEMS[dayStemIdx],
      dayMasterHangul: STEMS_KR[dayStemIdx],
      dayMasterElement: STEM_ELEMENTS[dayStemIdx],
      dayMasterElementPlain: ELEMENT_PLAIN[STEM_ELEMENTS[dayStemIdx]],
      natalStemIdxs: natalStemIdxs,
      natalBranchIdxs: natalBranchIdxs,
      solar: { year: solarY, month: solarM, day: solarD },
      lunar: { year: lunarY, month: lunarM, day: lunarD, isLeapMonth: lunarLeap },
      sajuYear: sajuYear,
      monthJeolgi: active.name,
      prevJeolgi: { name: active.name, year: active.year, month: active.month, day: active.day, dateText: active.dateText, jdKST: active.jdKST },
      nextJeolgi: pts[idx + 1] ? { name: pts[idx + 1].name, year: pts[idx + 1].year, month: pts[idx + 1].month, day: pts[idx + 1].day, dateText: pts[idx + 1].dateText, jdKST: pts[idx + 1].jdKST } : null,
      adjustedTime: adjustedTime,
      adjustedHour: unknownTime ? null : adjHour,
      adjustedMinute: unknownTime ? null : adjMin,
      dstApplied: dstApplied,
      solarTimeApplied: solarTimeApplied,
      birthJD: birthJD,
      engine: 'manseryeok-js/v1'
    };
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  // ─── 십성 · 합충 · 오행 ─────────────────────────────────────
  var GEN = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  var CTRL = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

  /** 일간(dayStemIdx)에서 본 다른 천간(otherStemIdx)의 십성 인덱스 */
  function tenGodIndex(dayStemIdx, otherStemIdx) {
    var de = STEM_ELEMENTS[dayStemIdx], oe = STEM_ELEMENTS[otherStemIdx];
    var samePolarity = (dayStemIdx % 2) === (otherStemIdx % 2);
    if (de === oe) return samePolarity ? 0 : 1;          // 比肩 · 劫財
    if (GEN[de] === oe) return samePolarity ? 2 : 3;      // 食神 · 傷官 (내가 낳음)
    if (CTRL[de] === oe) return samePolarity ? 4 : 5;     // 偏財 · 正財 (내가 다스림)
    if (CTRL[oe] === de) return samePolarity ? 6 : 7;     // 偏官 · 正官 (나를 다스림)
    return samePolarity ? 8 : 9;                          // 偏印 · 正印 (나를 낳아줌)
  }
  function tenGodName(dayStemIdx, otherStemIdx) { return TEN_GOD_NAMES[tenGodIndex(dayStemIdx, otherStemIdx)]; }

  // 지지 관계 (인덱스 쌍)
  var YUK_HAP = []; // 육합
  var CHUNG = [];
  var HAE = [];
  var PA = [];
  var HYEONG = [];
  (function buildRelations() {
    var pairs = [
      [YUK_HAP, [0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]],
      [CHUNG, [0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]],
      [HAE, [0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]],
      [PA, [0, 9], [1, 4], [2, 11], [3, 6], [5, 8], [7, 10]],
      [HYEONG, [2, 5], [5, 8], [8, 2], [1, 10], [10, 7], [7, 1], [0, 3], [3, 0]]
    ];
    for (var i = 0; i < pairs.length; i++) {
      var target = pairs[i][0];
      for (var j = 1; j < pairs[i].length; j++) target.push(pairs[i][j].slice());
    }
  })();
  var SAMHAP_GROUPS = [[8, 0, 4], [11, 3, 7], [2, 6, 10], [5, 9, 1]]; // 신자진 · 해묘미 · 인오술 · 사유축
  var STEM_HAP = [5, 6, 7, 8, 9, 0, 1, 2, 3, 4];                       // 갑기 을경 병신 정임 무계
  var STEM_CHUNG = { 0: 6, 6: 0, 1: 7, 7: 1, 2: 8, 8: 2, 3: 9, 9: 3 }; // 갑경 을신 병임 정계

  function hasPair(list, a, b) {
    for (var i = 0; i < list.length; i++) {
      if ((list[i][0] === a && list[i][1] === b) || (list[i][0] === b && list[i][1] === a)) return true;
    }
    return false;
  }
  function samhapGroupOf(branchIdx) {
    for (var g = 0; g < SAMHAP_GROUPS.length; g++) {
      if (SAMHAP_GROUPS[g].indexOf(branchIdx) >= 0) return g;
    }
    return -1;
  }

  /** 월지와 원국 지지 사이의 관계 점수 */
  function branchRelationScore(monthBranchIdx, natalBranchIdxs) {
    var unique = [];
    for (var i = 0; i < natalBranchIdxs.length; i++) {
      if (unique.indexOf(natalBranchIdxs[i]) < 0) unique.push(natalBranchIdxs[i]);
    }
    var score = 0;
    var tags = [];
    for (var j = 0; j < unique.length; j++) {
      var n = unique[j];
      if (n === monthBranchIdx) continue;
      if (hasPair(YUK_HAP, monthBranchIdx, n)) { score += 1.5; tags.push('육합'); }
      if (hasPair(CHUNG, monthBranchIdx, n)) { score -= 2.0; tags.push('충'); }
      if (hasPair(HYEONG, monthBranchIdx, n)) { score -= 1.0; tags.push('형'); }
      if (hasPair(HAE, monthBranchIdx, n)) { score -= 0.7; tags.push('해'); }
      if (hasPair(PA, monthBranchIdx, n)) { score -= 0.5; tags.push('파'); }
    }
    var g = samhapGroupOf(monthBranchIdx);
    var mateCount = 0;
    for (var k = 0; k < unique.length; k++) {
      if (unique[k] !== monthBranchIdx && samhapGroupOf(unique[k]) === g) mateCount++;
    }
    if (mateCount >= 2) { score += 1.5; tags.push('삼합'); }
    else if (mateCount === 1) { score += 0.5; tags.push('반합'); }
    return { score: score, tags: tags };
  }

  /** 월간과 원국 천간 사이의 관계 점수 */
  function stemRelationScore(monthStemIdx, natalStemIdxs) {
    var unique = [];
    for (var i = 0; i < natalStemIdxs.length; i++) {
      if (unique.indexOf(natalStemIdxs[i]) < 0) unique.push(natalStemIdxs[i]);
    }
    var score = 0, tags = [];
    for (var j = 0; j < unique.length; j++) {
      var n = unique[j];
      if (n === monthStemIdx) continue;
      if (STEM_HAP[monthStemIdx] === n) { score += 1.0; tags.push('천간합'); }
      if (STEM_CHUNG[monthStemIdx] === n) { score -= 1.5; tags.push('천간충'); }
    }
    return { score: score, tags: tags };
  }

  /** 원국 오행 세기 (천간 1 + 지지 1씩) */
  function countElements(natalStemIdxs, natalBranchIdxs) {
    var count = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
    for (var i = 0; i < natalStemIdxs.length; i++) count[STEM_ELEMENTS[natalStemIdxs[i]]] += 1;
    for (var j = 0; j < natalBranchIdxs.length; j++) count[BRANCH_ELEMENTS[natalBranchIdxs[j]]] += 1;
    return count;
  }

  // 십성 기본 점수 (이 달의 천간이 일간에게 무엇인지)
  var TEN_GOD_BASE = [1.0, -1.5, 2.0, -0.5, 1.5, 1.5, -2.0, 1.0, -1.0, 1.5];

  /**
   * 한 달 점수
   * @returns {{rawScore:number, tenGodIdx:number, breakdown:object}}
   */
  function scoreMonth(natal, monthStemIdx, monthBranchIdx) {
    var tgIdx = tenGodIndex(natal.dayStemIdx, monthStemIdx);
    var base = TEN_GOD_BASE[tgIdx];

    // 오행 보완: 부족한 기운(최소·1개 이하)을 채우면 +, 넘치는 기운(최대·4개 이상)이 또 오면 -
    var count = natal.elementCounts;
    var minCount = Math.min(count.木, count.火, count.土, count.金, count.水);
    var maxCount = Math.max(count.木, count.火, count.土, count.金, count.水);
    var monthEls = [STEM_ELEMENTS[monthStemIdx], BRANCH_ELEMENTS[monthBranchIdx]];
    var elementFit = 0;
    for (var e = 0; e < monthEls.length; e++) {
      var el = monthEls[e];
      if (count[el] === minCount && minCount <= 1) elementFit += 0.75;
      if (count[el] === maxCount && maxCount >= 4) elementFit -= 0.5;
    }
    if (elementFit > 1.5) elementFit = 1.5;
    if (elementFit < -1.0) elementFit = -1.0;

    // 지지 합충
    var br = branchRelationScore(monthBranchIdx, natal.natalBranchIdxs);
    // 천간 합충
    var sr = stemRelationScore(monthStemIdx, natal.natalStemIdxs);

    var raw = base + elementFit + br.score + sr.score;
    return {
      rawScore: Math.round(raw * 100) / 100,
      tenGodIdx: tgIdx,
      breakdown: {
        tenGodBase: base,
        elementFit: Math.round(elementFit * 100) / 100,
        branchScore: br.score,
        branchTags: br.tags,
        stemScore: sr.score,
        stemTags: sr.tags
      }
    };
  }

  var STATUS_LABEL = { good: '좋은 달', normal: '무난한 달', caution: '조심할 달' };

  /** 해당 달의 가운데 날(15일)이 속한 절기월 정보 — 양력 1~12월을 절기월에 매칭 */
  function getMonthlyPillarsForYear(year) {
    var pts = getJeolgiTimeline(year);
    var out = [];
    for (var m = 1; m <= 12; m++) {
      var midJD = dateToJD(year, m, 15, 0, 0);
      var idx = 0;
      for (var i = 0; i < pts.length; i++) {
        if (midJD >= pts[i].jdKST) idx = i; else break;
      }
      var start = pts[idx];
      var end = pts[idx + 1];
      if (!start || !end) continue;
      var yStem = (((start.sajuYear - 4) % 10) + 10) % 10;
      var firstMonthStem = ((yStem % 5) * 2 + 2) % 10;
      var sIdx = (firstMonthStem + start.monthOrder) % 10;
      var bIdx = start.branchIdx;
      out.push({
        month: m,
        start: start, end: end,
        ganzi: STEMS[sIdx] + BRANCHES[bIdx],
        ganziHangul: STEMS_KR[sIdx] + BRANCHES_KR[bIdx],
        stemIdx: sIdx, branchIdx: bIdx,
        sajuYear: start.sajuYear,
        rangeText: start.name + ' ' + start.dateText + ' ~ ' + end.name + ' ' + end.dateText
      });
    }
    return out;
  }

  /**
   * 2027년(또는 지정 연도) 열두 달 운세 달력 계산.
   * @param {object} pillars calculatePillars() 결과
   * @param {number} [targetYear=2027]
   */
  function getFortuneCalendar(pillars, targetYear) {
    var year = targetYear || 2027;
    var natal = {
      dayStemIdx: pillars.dayStemIdx,
      natalStemIdxs: pillars.natalStemIdxs,
      natalBranchIdxs: pillars.natalBranchIdxs,
      elementCounts: countElements(pillars.natalStemIdxs, pillars.natalBranchIdxs)
    };
    var baseMonths = getMonthlyPillarsForYear(year);
    var months = baseMonths.map(function (bm) {
      var sc = scoreMonth(natal, bm.stemIdx, bm.branchIdx);
      return {
        month: bm.month,
        label: bm.month + '월',
        start: { jeolgi: bm.start.name, year: bm.start.year, month: bm.start.month, day: bm.start.day, dateText: bm.start.dateText },
        end: { jeolgi: bm.end.name, year: bm.end.year, month: bm.end.month, day: bm.end.day, dateText: bm.end.dateText },
        rangeText: bm.rangeText,
        ganzi: bm.ganzi,
        ganziHangul: bm.ganziHangul,
        stem: STEMS[bm.stemIdx], branch: BRANCHES[bm.branchIdx],
        stemHangul: STEMS_KR[bm.stemIdx], branchHangul: BRANCHES_KR[bm.branchIdx],
        stemElement: STEM_ELEMENTS[bm.stemIdx], branchElement: BRANCH_ELEMENTS[bm.branchIdx],
        stemElementPlain: ELEMENT_PLAIN[STEM_ELEMENTS[bm.stemIdx]],
        branchElementPlain: ELEMENT_PLAIN[BRANCH_ELEMENTS[bm.branchIdx]],
        tenGodIdx: sc.tenGodIdx,
        tenGod: TEN_GOD_NAMES[sc.tenGodIdx],
        tenGodPlain: TEN_GOD_PLAIN[sc.tenGodIdx],
        rawScore: sc.rawScore,
        breakdown: sc.breakdown,
        status: 'normal',
        statusLabel: STATUS_LABEL.normal,
        keyword: KEYWORDS[sc.tenGodIdx],
        tip: ''
      };
    });

    // 열두 달을 견줘: 점수 상위 3개 달 = 좋은 달, 하위 3개 달 = 조심할 달, 나머지 = 무난한 달
    var ranked = months.slice().sort(function (a, b) {
      if (b.rawScore !== a.rawScore) return b.rawScore - a.rawScore;
      return a.month - b.month;
    });
    for (var r = 0; r < ranked.length; r++) {
      var st = r < 3 ? 'good' : (r >= ranked.length - 3 ? 'caution' : 'normal');
      ranked[r].status = st;
      ranked[r].statusLabel = STATUS_LABEL[st];
      ranked[r].rank = r + 1;
    }
    for (var i = 0; i < months.length; i++) {
      var mo = months[i];
      mo.tip = TIPS[mo.status][mo.tenGodIdx];
    }

    var goodMonths = months.filter(function (m) { return m.status === 'good'; }).map(function (m) { return m.month; });
    var cautionMonths = months.filter(function (m) { return m.status === 'caution'; }).map(function (m) { return m.month; });

    return {
      year: year,
      ganziYear: pillars.sajuYear === year ? pillars.year : (function () {
        var ys = (((year - 4) % 10) + 10) % 10;
        var yb = (((year - 4) % 12) + 12) % 12;
        return STEMS[ys] + BRANCHES[yb];
      })(),
      dayMasterElement: pillars.dayMasterElement,
      elementCounts: natal.elementCounts,
      months: months,
      bestMonths: goodMonths,
      cautionMonths: cautionMonths,
      bestText: goodMonths.map(function (m) { return m + '월'; }).join(' · '),
      cautionText: cautionMonths.map(function (m) { return m + '월'; }).join(' · '),
      traits: DAY_MASTER_TRAITS[pillars.dayStemIdx].slice(),
      notes: {
        dayMaster: pillars.dayMaster,
        dayMasterHangul: pillars.dayMasterHangul,
        dayMasterElementPlain: pillars.dayMasterElementPlain
      }
    };
  }

  // ─── 공개 API ──────────────────────────────────────────────
  return {
    STEMS: STEMS, BRANCHES: BRANCHES, STEMS_KR: STEMS_KR, BRANCHES_KR: BRANCHES_KR,
    STEM_ELEMENTS: STEM_ELEMENTS, BRANCH_ELEMENTS: BRANCH_ELEMENTS,
    ELEMENT_PLAIN: ELEMENT_PLAIN, TEN_GOD_NAMES: TEN_GOD_NAMES,
    KEYWORDS: KEYWORDS, TIPS: TIPS, DAY_MASTER_TRAITS: DAY_MASTER_TRAITS,
    STATUS_LABEL: STATUS_LABEL,
    solarToLunar: solarToLunar,
    lunarToSolar: lunarToSolar,
    isValidSolar: isValidSolar,
    isValidLunar: isValidLunar,
    getMonthDayCount: getMonthDayCount,
    getLunarLeapMonth: getLunarLeapMonth,
    getJeolgiTimeline: getJeolgiTimeline,
    getMonthlyPillarsForYear: getMonthlyPillarsForYear,
    calculatePillars: calculatePillars,
    tenGodIndex: tenGodIndex,
    tenGodName: tenGodName,
    countElements: countElements,
    getFortuneCalendar: getFortuneCalendar,
    scoreMonth: scoreMonth
  };
});
