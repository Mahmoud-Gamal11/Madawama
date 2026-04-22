'use strict';
/* ══════════════════════════════════════
  STORAGE HELPERS
══════════════════════════════════════ */
const LS = {
  get: k => { try { const v = localStorage.getItem(k); return v !== null ? JSON.parse(v) : null; } catch(e){ return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} },
  del: k => { try { localStorage.removeItem(k); } catch(e){} }
};

/* ══════════════════════════════════════
  STATE
══════════════════════════════════════ */
let currentUser  = null;
let userData     = null;
let prayerTimes  = null;
let prayers      = { fajr:false, dhuhr:false, asr:false, maghrib:false, isha:false };
let donePrayers  = 0;
let userLat      = null, userLng = null;
let locationAsked = false;
let curQuranTab  = 'ayat';
let curAzkarTab  = 'morning';
let countdownTimer = null;
let notifTimers  = [];
let settings     = { notifications: false, calcMethod: '5' };

// Tasbih state
let tasbihIdx      = 0;
let tasbihCurrent  = 0;
let tasbihSessions = 0;

// Azkar state
let azkarDone = {};  // { morning: [false,false,...], evening: [...] }

const PRAYER_NAMES = { fajr:'الفجر', dhuhr:'الظهر', asr:'العصر', maghrib:'المغرب', isha:'العشاء' };
const PRAYER_KEYS  = ['fajr','dhuhr','asr','maghrib','isha'];
const API_KEYS     = { fajr:'Fajr', dhuhr:'Dhuhr', asr:'Asr', maghrib:'Maghrib', isha:'Isha' };
const POINTS       = { fajr:20, dhuhr:10, asr:10, maghrib:10, isha:10 };

/* ══════════════════════════════════════
  CONTENT DATA — LEVELS
══════════════════════════════════════ */
const LEVELS = [
  {level:1,title:'المبتدئ',badge:'مبتدئ',emoji:'🌱',base:0,next:200},
  {level:2,title:'الساعي',badge:'ساعي',emoji:'🌿',base:200,next:500},
  {level:3,title:'المداوم',badge:'مداوم',emoji:'☘️',base:500,next:1000},
  {level:4,title:'المحافظ',badge:'محافظ',emoji:'🍀',base:1000,next:2000},
  {level:5,title:'المثابر',badge:'مثابر',emoji:'🌸',base:2000,next:3500},
  {level:6,title:'المتهجد',badge:'متهجد',emoji:'🌺',base:3500,next:5500},
  {level:7,title:'الخاشع',badge:'خاشع',emoji:'🕌',base:5500,next:8000},
  {level:8,title:'المنيب',badge:'منيب',emoji:'📿',base:8000,next:11000},
  {level:9,title:'الأواب',badge:'أواب',emoji:'⭐',base:11000,next:15000},
  {level:10,title:'الولي',badge:'ولي 🏆',emoji:'🌙',base:15000,next:99999},
];
function getLevel(pts) {
  for (let i = LEVELS.length-1; i >= 0; i--) {
    if (pts >= LEVELS[i].base) return LEVELS[i];
  }
  return LEVELS[0];
}

/* ══════════════════════════════════════
   DAILY CONTENT
══════════════════════════════════════ */
const AYAT = [
  {text:'﴿ إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَّوْقُوتًا ﴾', src:'سورة النساء — آية 103'},
  {text:'﴿ وَأَقِمِ الصَّلَاةَ إِنَّ الصَّلَاةَ تَنْهَىٰ عَنِ الْفَحْشَاءِ وَالْمُنكَرِ ﴾', src:'سورة العنكبوت — آية 45'},
  {text:'﴿ حَٰفِظُوا عَلَى الصَّلَوَٰتِ وَالصَّلَوٰةِ الْوُسْطَىٰ وَقُومُوا لِلَّهِ قَٰنِتِينَ ﴾', src:'سورة البقرة — آية 238'},
  {text:'﴿ وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ وَإِنَّهَا لَكَبِيرَةٌ إِلَّا عَلَى الْخَاشِعِينَ ﴾', src:'سورة البقرة — آية 45'},
  {text:'﴿ قَدْ أَفْلَحَ الْمُؤْمِنُونَ ۞ الَّذِينَ هُمْ فِي صَلَاتِهِمْ خَاشِعُونَ ﴾', src:'سورة المؤمنون — آية 1-2'},
  {text:'﴿ وَأَقِمِ الصَّلَاةَ طَرَفَيِ النَّهَارِ وَزُلَفًا مِنَ اللَّيْلِ ﴾', src:'سورة هود — آية 114'},
];
const AHADITH = [
  {text:'«أفضل الأعمال إلى الله الصلاة لأول وقتها، ثم بر الوالدين، ثم الجهاد في سبيل الله»', src:'متفق عليه'},
  {text:'«مثل الصلوات الخمس كمثل نهر جارٍ غمر على باب أحدكم، يغتسل منه كل يوم خمس مرات»', src:'رواه مسلم'},
  {text:'«أول ما يُحاسب به العبد يوم القيامة الصلاة، فإن صلحت صلح سائر عمله»', src:'رواه الترمذي'},
  {text:'«الصلوات الخمس كفارة لما بينهن، ما اجتنبت الكبائر»', src:'رواه مسلم'},
];

const AYAT_CONTENT = [
  {arabic:'﴿ إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَّوْقُوتًا ﴾',trans:'إن الصلاة فريضة واجبة على المؤمنين في أوقات محددة لا تتأخر',ref:'سورة النساء — آية 103'},
  {arabic:'﴿ وَأَقِمِ الصَّلَاةَ إِنَّ الصَّلَاةَ تَنْهَىٰ عَنِ الْفَحْشَاءِ وَالْمُنكَرِ ﴾',trans:'أدِّ الصلاة على وجهها، فإنها تصرف صاحبها عن المعاصي والمحرمات',ref:'سورة العنكبوت — آية 45'},
  {arabic:'﴿ حَٰفِظُوا عَلَى الصَّلَوَٰتِ وَالصَّلَوٰةِ الْوُسْطَىٰ وَقُومُوا لِلَّهِ قَٰنِتِينَ ﴾',trans:'حافظوا على أداء جميع الصلوات وبخاصة صلاة العصر، وقوموا خاشعين لله',ref:'سورة البقرة — آية 238'},
  {arabic:'﴿ قَدْ أَفْلَحَ الْمُؤْمِنُونَ ۞ الَّذِينَ هُمْ فِي صَلَاتِهِمْ خَاشِعُونَ ﴾',trans:'قد فاز وسعد المؤمنون، الذين يصلّون بقلوب حاضرة خاشعة لله',ref:'سورة المؤمنون — آية 1-2'},
  {arabic:'﴿ وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ وَإِنَّهَا لَكَبِيرَةٌ إِلَّا عَلَى الْخَاشِعِينَ ﴾',trans:'استعينوا بالصبر والصلاة على أمور الدنيا، وهي ثقيلة إلا على من خشع لله',ref:'سورة البقرة — آية 45'},
  {arabic:'﴿ فَوَيْلٌ لِّلْمُصَلِّينَ ۞ الَّذِينَ هُمْ عَن صَلَاتِهِمْ سَاهُونَ ﴾',trans:'العذاب الشديد لمن يصلّون ثم يتهاونون بها أو يُخرجونها عن وقتها',ref:'سورة الماعون — آية 4-5'},
];
const HADITH_CONTENT = [
  {narr:'عن عبدالله بن مسعود رضي الله عنه:',text:'سألت النبي ﷺ أي العمل أحب إلى الله؟ قال: «الصلاة على وقتها» ثم قال: «بر الوالدين» ثم قال: «الجهاد في سبيل الله»',ref:'متفق عليه'},
  {narr:'عن جابر بن عبدالله رضي الله عنه:',text:'قال رسول الله ﷺ: «مثل الصلوات الخمس كمثل نهر جارٍ غمر على باب أحدكم، يغتسل منه كل يوم خمس مرات»',ref:'رواه مسلم'},
  {narr:'عن أبي هريرة رضي الله عنه:',text:'قال رسول الله ﷺ: «أول ما يُحاسب به العبد يوم القيامة من عمله صلاته، فإن صلحت فقد أفلح وأنجح، وإن فسدت فقد خاب وخسر»',ref:'رواه الترمذي'},
  {narr:'عن عثمان بن عفان رضي الله عنه:',text:'قال رسول الله ﷺ: «من صلّى العشاء في جماعة فكأنما قام نصف الليل، ومن صلّى الصبح في جماعة فكأنما قام الليل كله»',ref:'رواه مسلم'},
  {narr:'عن أبي هريرة رضي الله عنه:',text:'قال رسول الله ﷺ: «الصلوات الخمس، والجمعة إلى الجمعة، ورمضان إلى رمضان، مكفّرات ما بينهن إذا اجتُنبت الكبائر»',ref:'رواه مسلم'},
];
const DUA_CONTENT = [
  {title:'دعاء بعد الصلاة',text:'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ، وَشُكْرِكَ، وَحُسْنِ عِبَادَتِكَ',ref:'رواه أبو داود'},
  {title:'دعاء الاستيقاظ لصلاة الفجر',text:'الحَمدُ للهِ الَّذي أَحيَانَا بَعدَ مَا أَمَاتَنَا وَإِلَيهِ النُّشُور',ref:'رواه البخاري'},
  {title:'دعاء الدخول إلى المسجد',text:'اللَّهُمَّ افتَح لِي أَبوَابَ رَحمَتِكَ',ref:'رواه مسلم'},
  {title:'دعاء الخروج من المسجد',text:'اللَّهُمَّ إِنِّي أَسأَلُكَ مِن فَضلِكَ',ref:'رواه مسلم'},
  {title:'دعاء القنوت',text:'اللَّهُمَّ اهدِنِي فِيمَن هَدَيتَ، وَعَافِنِي فِيمَن عَافَيتَ، وَتَوَلَّنِي فِيمَن تَوَلَّيتَ',ref:'رواه الترمذي'},
];

/* ══════════════════════════════════════
   AZKAR DATA
══════════════════════════════════════ */
const AZKAR_DATA = {
  morning: [
    {arabic:'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ، اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ...', trans:'آية الكرسي — قراءتها تحفظك من الشيطان حتى المساء', ref:'رواه البخاري', count:1},
    {arabic:'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ', trans:'أصبحنا وأصبح الملك لله', ref:'رواه مسلم', count:1},
    {arabic:'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ', trans:'اللهم بك أصبحنا', ref:'رواه الترمذي', count:1},
    {arabic:'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', trans:'من قالها مئة مرة غُفرت ذنوبه وإن كانت مثل زبد البحر', ref:'رواه البخاري ومسلم', count:100},
    {arabic:'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', trans:'من قالها عشراً كان كمن أعتق أربعة أنفس من ولد إسماعيل', ref:'رواه البخاري ومسلم', count:10},
    {arabic:'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ', trans:'سيد الاستغفار — من قاله موقناً فمات دخل الجنة', ref:'رواه البخاري', count:1},
    {arabic:'اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي', trans:'دعاء العافية', ref:'رواه أبو داود', count:3},
  ],
  evening: [
    {arabic:'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ، اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ...', trans:'آية الكرسي — قراءتها تحفظك من الشيطان حتى الصباح', ref:'رواه البخاري', count:1},
    {arabic:'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ', trans:'أمسينا وأمسى الملك لله', ref:'رواه مسلم', count:1},
    {arabic:'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ', trans:'اللهم بك أمسينا', ref:'رواه الترمذي', count:1},
    {arabic:'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', trans:'من قالها مئة مرة غُفرت ذنوبه وإن كانت مثل زبد البحر', ref:'رواه البخاري ومسلم', count:100},
    {arabic:'اللَّهُمَّ إِنِّي أَمْسَيْتُ أُشْهِدُكَ، وَأُشْهِدُ حَمَلَةَ عَرْشِكَ، وَمَلَائِكَتَكَ، وَجَمِيعَ خَلْقِكَ، أَنَّكَ أَنْتَ اللَّهُ لَا إِلَٰهَ إِلَّا أَنْتَ', trans:'يُكتب له عتق ربع رقبة', ref:'رواه أبو داود', count:4},
    {arabic:'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ', trans:'من قالها ثلاثاً لم يضره شيء حتى يصبح', ref:'رواه أبو داود والترمذي', count:3},
    {arabic:'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ', trans:'دعاء العافية في الدنيا والآخرة', ref:'رواه أبو داود', count:1},
  ]
};

/* ══════════════════════════════════════
   TASBIH DATA
══════════════════════════════════════ */
const TASBIH_LIST = [
  {label:'سبحان الله',  phrase:'سُبْحَانَ اللَّهِ',   target:33},
  {label:'الحمد لله',   phrase:'الْحَمْدُ لِلَّهِ',   target:33},
  {label:'الله أكبر',   phrase:'اللَّهُ أَكْبَرُ',    target:33},
  {label:'لا إله إلا الله', phrase:'لَا إِلَٰهَ إِلَّا اللَّهُ', target:100},
  {label:'الاستغفار',   phrase:'أَسْتَغْفِرُ اللَّهَ', target:100},
  {label:'الصلاة على النبي', phrase:'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ', target:100},
];

/* ══════════════════════════════════════
   ASMA UL HUSNA
══════════════════════════════════════ */
const ASMA_DATA = [
  {num:1, arabic:'الرَّحْمَٰنُ',    name:'الرحمن',    meaning:'الذي وسعت رحمته كل شيء'},
  {num:2, arabic:'الرَّحِيمُ',     name:'الرحيم',    meaning:'الدائم الرحمة بالمؤمنين'},
  {num:3, arabic:'الْمَلِكُ',     name:'الملك',     meaning:'المالك للكون والمتصرف فيه'},
  {num:4, arabic:'الْقُدُّوسُ',   name:'القدوس',    meaning:'المنزّه عن كل نقص'},
  {num:5, arabic:'السَّلَامُ',    name:'السلام',    meaning:'الذي سلم من كل عيب'},
  {num:6, arabic:'الْمُؤْمِنُ',   name:'المؤمن',    meaning:'الذي يصدّق عباده'},
  {num:7, arabic:'الْمُهَيْمِنُ', name:'المهيمن',   meaning:'الرقيب الحافظ لكل شيء'},
  {num:8, arabic:'الْعَزِيزُ',    name:'العزيز',    meaning:'الغالب الذي لا يُغلب'},
  {num:9, arabic:'الْجَبَّارُ',   name:'الجبار',    meaning:'الذي يجبر الكسر ويقهر العصاة'},
  {num:10,arabic:'الْمُتَكَبِّرُ',name:'المتكبر',   meaning:'المتعظّم عن كل سوء'},
  {num:11,arabic:'الْخَالِقُ',    name:'الخالق',    meaning:'الذي خلق الكون من العدم'},
  {num:12,arabic:'الْبَارِئُ',    name:'البارئ',    meaning:'المبدع للأشياء بلا مثال'},
  {num:13,arabic:'الْمُصَوِّرُ',  name:'المصور',    meaning:'الذي يصوّر الخلق كيف يشاء'},
  {num:14,arabic:'الْغَفَّارُ',   name:'الغفار',    meaning:'كثير المغفرة للذنوب'},
  {num:15,arabic:'الْقَهَّارُ',   name:'القهار',    meaning:'الغالب على كل شيء'},
  {num:16,arabic:'الْوَهَّابُ',   name:'الوهاب',    meaning:'كثير العطاء بلا عوض'},
  {num:17,arabic:'الرَّزَّاقُ',   name:'الرزاق',    meaning:'الذي يرزق كل المخلوقات'},
  {num:18,arabic:'الْفَتَّاحُ',   name:'الفتاح',    meaning:'الذي يفتح أبواب الخير والرحمة'},
  {num:19,arabic:'الْعَلِيمُ',    name:'العليم',    meaning:'المحيط علمه بكل شيء'},
  {num:20,arabic:'الْقَابِضُ',    name:'القابض',    meaning:'الذي يقبض الأرواح والأرزاق'},
  {num:21,arabic:'الْبَاسِطُ',    name:'الباسط',    meaning:'الذي يبسط الرزق لمن يشاء'},
  {num:22,arabic:'الْخَافِضُ',    name:'الخافض',    meaning:'الذي يخفض المتكبرين'},
  {num:23,arabic:'الرَّافِعُ',    name:'الرافع',    meaning:'الذي يرفع المؤمنين والصالحين'},
  {num:24,arabic:'الْمُعِزُّ',    name:'المعز',     meaning:'الذي يهب العزة لمن يشاء'},
  {num:25,arabic:'الْمُذِلُّ',    name:'المذل',     meaning:'الذي يذل الكافرين والمتكبرين'},
  {num:26,arabic:'السَّمِيعُ',    name:'السميع',    meaning:'الذي يسمع كل شيء'},
  {num:27,arabic:'الْبَصِيرُ',    name:'البصير',    meaning:'الذي يرى كل شيء'},
  {num:28,arabic:'الْحَكَمُ',     name:'الحكم',     meaning:'الحاكم العادل'},
  {num:29,arabic:'الْعَدْلُ',     name:'العدل',     meaning:'البالغ في العدالة'},
  {num:30,arabic:'اللَّطِيفُ',    name:'اللطيف',    meaning:'العالم بدقائق الأمور'},
  {num:31,arabic:'الْخَبِيرُ',    name:'الخبير',    meaning:'المحيط علمه بكل شيء خفي'},
  {num:32,arabic:'الْحَلِيمُ',    name:'الحليم',    meaning:'الذي لا يعجل بالعقوبة'},
  {num:33,arabic:'الْعَظِيمُ',    name:'العظيم',    meaning:'البالغ في العظمة'},
  {num:34,arabic:'الْغَفُورُ',    name:'الغفور',    meaning:'الواسع المغفرة'},
  {num:35,arabic:'الشَّكُورُ',    name:'الشكور',    meaning:'الذي يجازي على القليل'},
  {num:36,arabic:'الْعَلِيُّ',    name:'العلي',     meaning:'المتعالي فوق كل شيء'},
  {num:37,arabic:'الْكَبِيرُ',    name:'الكبير',    meaning:'الكبير في ذاته وصفاته'},
  {num:38,arabic:'الْحَفِيظُ',    name:'الحفيظ',    meaning:'الحافظ لكل شيء'},
  {num:39,arabic:'الْمُقِيتُ',    name:'المقيت',    meaning:'الذي يرزق كل مخلوق قوته'},
  {num:40,arabic:'الْحَسِيبُ',    name:'الحسيب',    meaning:'المحاسب على الأعمال'},
  {num:41,arabic:'الْجَلِيلُ',    name:'الجليل',    meaning:'العظيم المجد والجلال'},
  {num:42,arabic:'الْكَرِيمُ',    name:'الكريم',    meaning:'الواسع الكرم والجود'},
  {num:43,arabic:'الرَّقِيبُ',    name:'الرقيب',    meaning:'المراقب لكل شيء'},
  {num:44,arabic:'الْمُجِيبُ',    name:'المجيب',    meaning:'المجيب لدعاء عباده'},
  {num:45,arabic:'الْوَاسِعُ',    name:'الواسع',    meaning:'الواسع في كل صفاته'},
  {num:46,arabic:'الْحَكِيمُ',    name:'الحكيم',    meaning:'المحكم في أقواله وأفعاله'},
  {num:47,arabic:'الْوَدُودُ',    name:'الودود',    meaning:'الذي يحب عباده الصالحين'},
  {num:48,arabic:'الْمَجِيدُ',    name:'المجيد',    meaning:'العظيم المجد والشرف'},
  {num:49,arabic:'الْبَاعِثُ',    name:'الباعث',    meaning:'الذي يبعث الموتى يوم القيامة'},
  {num:50,arabic:'الشَّهِيدُ',    name:'الشهيد',    meaning:'الشاهد على كل شيء'},
  {num:51,arabic:'الْحَقُّ',      name:'الحق',      meaning:'الثابت الوجود حقاً'},
  {num:52,arabic:'الْوَكِيلُ',    name:'الوكيل',    meaning:'الكفيل بأرزاق العباد'},
  {num:53,arabic:'الْقَوِيُّ',    name:'القوي',     meaning:'الكامل القوة'},
  {num:54,arabic:'الْمَتِينُ',    name:'المتين',    meaning:'الشديد القوة'},
  {num:55,arabic:'الْوَلِيُّ',    name:'الولي',     meaning:'الناصر والمحب للمؤمنين'},
  {num:56,arabic:'الْحَمِيدُ',    name:'الحميد',    meaning:'المستحق للحمد والثناء'},
  {num:57,arabic:'الْمُحْصِي',    name:'المحصي',    meaning:'العالم بعدد كل شيء'},
  {num:58,arabic:'الْمُبْدِئُ',   name:'المبدئ',    meaning:'الذي بدأ خلق الكون'},
  {num:59,arabic:'الْمُعِيدُ',    name:'المعيد',    meaning:'الذي يعيد الخلق بعد الفناء'},
  {num:60,arabic:'الْمُحْيِي',    name:'المحيي',    meaning:'الذي يهب الحياة'},
  {num:61,arabic:'الْمُمِيتُ',    name:'المميت',    meaning:'الذي يميت الخلق'},
  {num:62,arabic:'الْحَيُّ',      name:'الحي',      meaning:'الدائم الحياة الكاملة'},
  {num:63,arabic:'الْقَيُّومُ',   name:'القيوم',    meaning:'القائم بنفسه والقيوم على غيره'},
  {num:64,arabic:'الْوَاجِدُ',    name:'الواجد',    meaning:'الغني الذي لا يفتقر'},
  {num:65,arabic:'الْمَاجِدُ',    name:'الماجد',    meaning:'الكريم الواسع'},
  {num:66,arabic:'الْوَاحِدُ',    name:'الواحد',    meaning:'المتفرد بالوحدانية'},
  {num:67,arabic:'الْأَحَدُ',     name:'الأحد',     meaning:'الفرد الذي لا شريك له'},
  {num:68,arabic:'الصَّمَدُ',     name:'الصمد',     meaning:'السيد المقصود في الحوائج'},
  {num:69,arabic:'الْقَادِرُ',    name:'القادر',    meaning:'الذي له كمال القدرة'},
  {num:70,arabic:'الْمُقْتَدِرُ', name:'المقتدر',   meaning:'البالغ القدرة'},
  {num:71,arabic:'الْمُقَدِّمُ',  name:'المقدم',    meaning:'الذي يقدم من يشاء'},
  {num:72,arabic:'الْمُؤَخِّرُ',  name:'المؤخر',    meaning:'الذي يؤخر من يشاء'},
  {num:73,arabic:'الْأَوَّلُ',    name:'الأول',     meaning:'الذي لا شيء قبله'},
  {num:74,arabic:'الْآخِرُ',      name:'الآخر',     meaning:'الذي لا شيء بعده'},
  {num:75,arabic:'الظَّاهِرُ',    name:'الظاهر',    meaning:'الغالب على كل شيء'},
  {num:76,arabic:'الْبَاطِنُ',    name:'الباطن',    meaning:'العالم بالسرائر والخفايا'},
  {num:77,arabic:'الْوَالِي',     name:'الوالي',    meaning:'المالك للأشياء كلها'},
  {num:78,arabic:'الْمُتَعَالِي', name:'المتعالي',  meaning:'المرتفع فوق كل شيء'},
  {num:79,arabic:'الْبَرُّ',      name:'البر',      meaning:'الكثير الإحسان والبر'},
  {num:80,arabic:'التَّوَّابُ',   name:'التواب',    meaning:'الذي يقبل التوبة'},
  {num:81,arabic:'الْمُنْتَقِمُ', name:'المنتقم',   meaning:'الذي ينتقم من الظالمين'},
  {num:82,arabic:'الْعَفُوُّ',    name:'العفو',     meaning:'الذي يعفو عن الذنوب'},
  {num:83,arabic:'الرَّؤُوفُ',    name:'الرؤوف',    meaning:'الذي بالغ في الرحمة والرأفة'},
  {num:84,arabic:'مَالِكُ الْمُلْكِ',name:'مالك الملك',meaning:'المالك الحقيقي للكون'},
  {num:85,arabic:'ذُو الْجَلَالِ',name:'ذو الجلال', meaning:'صاحب الجلال والإكرام'},
  {num:86,arabic:'الْمُقْسِطُ',   name:'المقسط',    meaning:'العادل في حكمه'},
  {num:87,arabic:'الْجَامِعُ',    name:'الجامع',    meaning:'الجامع للخلق يوم القيامة'},
  {num:88,arabic:'الْغَنِيُّ',    name:'الغني',     meaning:'المستغني عن كل شيء'},
  {num:89,arabic:'الْمُغْنِي',    name:'المغني',    meaning:'الذي يغني من يشاء'},
  {num:90,arabic:'الْمَانِعُ',    name:'المانع',    meaning:'الذي يمنع ما يشاء'},
  {num:91,arabic:'الضَّارُّ',     name:'الضار',     meaning:'الذي يقدر على الضر'},
  {num:92,arabic:'النَّافِعُ',    name:'النافع',    meaning:'الذي ينفع من يشاء'},
  {num:93,arabic:'النُّورُ',      name:'النور',     meaning:'المنوّر للقلوب والأرض'},
  {num:94,arabic:'الْهَادِي',     name:'الهادي',    meaning:'الذي يهدي من يشاء'},
  {num:95,arabic:'الْبَدِيعُ',    name:'البديع',    meaning:'الذي ابتدع الخلق بلا مثال'},
  {num:96,arabic:'الْبَاقِي',     name:'الباقي',    meaning:'الدائم الوجود الذي لا يفنى'},
  {num:97,arabic:'الْوَارِثُ',    name:'الوارث',    meaning:'الذي يرث الأرض ومن عليها'},
  {num:98,arabic:'الرَّشِيدُ',    name:'الرشيد',    meaning:'الذي يدبر أمور خلقه بحكمة'},
  {num:99,arabic:'الصَّبُورُ',    name:'الصبور',    meaning:'الذي لا يعجل بعقوبة العصاة'},
];

/* ══════════════════════════════════════
   STAR BACKGROUND
══════════════════════════════════════ */
(function bgStars() {
  const canvas = document.getElementById('bgCanvas');
  const ctx = canvas.getContext('2d');
  let stars = [];
  function resize() { canvas.width = innerWidth; canvas.height = innerHeight; makeStars(); }
  function makeStars() {
    stars = Array.from({length:90}, () => ({
      x:Math.random()*canvas.width, y:Math.random()*canvas.height,
      r:Math.random()*1.3+0.2, alpha:Math.random()*0.45+0.08,
      speed:Math.random()*0.006+0.002, phase:Math.random()*Math.PI*2,
    }));
  }
  let f = 0;
  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height); f++;
    stars.forEach(s => {
      const a = s.alpha*(0.5+0.5*Math.sin(f*s.speed+s.phase));
      ctx.beginPath(); ctx.arc(s.x,s.y,s.r,0,Math.PI*2);
      ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fill();
    });
    requestAnimationFrame(draw);
  }
  resize(); draw(); addEventListener('resize', resize);
})();

/* ══════════════════════════════════════
   CONFETTI
══════════════════════════════════════ */
function launchConfetti() {
  const c = document.getElementById('confettiCanvas');
  const x = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight; c.style.display = 'block';
  const colors = ['#4ade80','#fbbf24','#60a5fa','#f472b6','#34d399','#a78bfa','#fb923c'];
  const p = Array.from({length:140}, () => ({
    x:Math.random()*c.width, y:Math.random()*c.height-c.height,
    w:Math.random()*11+4, h:Math.random()*6+3,
    color:colors[Math.floor(Math.random()*colors.length)],
    r:Math.random()*Math.PI*2, rs:(Math.random()-.5)*0.18,
    vy:Math.random()*3.5+1.5, vx:(Math.random()-.5)*2.5, drag:0.98,
  }));
  let frames = 0;
  function tick() {
    x.clearRect(0,0,c.width,c.height);
    p.forEach(q => {
      q.y+=q.vy; q.x+=q.vx; q.r+=q.rs; q.vx*=q.drag;
      x.save(); x.translate(q.x,q.y); x.rotate(q.r);
      x.fillStyle=q.color; x.fillRect(-q.w/2,-q.h/2,q.w,q.h); x.restore();
    });
    if(++frames<120) requestAnimationFrame(tick); else c.style.display='none';
  }
  tick();
}

/* ══════════════════════════════════════
   HIJRI DATE
══════════════════════════════════════ */
function showHijriDate() {
  try {
    const hijri = new Date().toLocaleDateString('ar-SA-u-ca-islamic',{day:'numeric',month:'long',year:'numeric'});
    const greg  = new Date().toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long'});
    const el = document.getElementById('hijriRow');
    if(el) el.innerHTML = `${greg} — <span>${hijri}</span>`;
  } catch(e){}
}

/* ══════════════════════════════════════
   DATE HELPERS
══════════════════════════════════════ */
function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function todayKey()     { return dateKey(new Date()); }
function yesterdayKey() { const d=new Date(); d.setDate(d.getDate()-1); return dateKey(d); }

/* ══════════════════════════════════════
   PRAYER TIME HELPERS
══════════════════════════════════════ */
function to12h(t) {
  if(!t) return '--:--';
  const [h,m] = t.split(':').map(Number);
  return `${h%12||12}:${String(m).padStart(2,'0')} ${h>=12?'م':'ص'}`;
}
function getMinutes(t) {
  if(!t) return 0;
  const [h,m] = t.split(':').map(Number);
  return h*60+m;
}
function getNowMinutes() { const n=new Date(); return n.getHours()*60+n.getMinutes(); }
function getNowSeconds() { const n=new Date(); return n.getHours()*3600+n.getMinutes()*60+n.getSeconds(); }

function getCurrentPrayer() {
  if(!prayerTimes) return null;
  const now = getNowMinutes();
  let cur = PRAYER_KEYS[0];
  for(const k of PRAYER_KEYS) { if(now>=getMinutes(prayerTimes[API_KEYS[k]])) cur=k; }
  return cur;
}
function getNextPrayer() {
  if(!prayerTimes) return null;
  const now = getNowMinutes();
  for(const k of PRAYER_KEYS) {
    if(getMinutes(prayerTimes[API_KEYS[k]])>now)
      return {id:k,name:PRAYER_NAMES[k],t:prayerTimes[API_KEYS[k]],min:getMinutes(prayerTimes[API_KEYS[k]])};
  }
  return {id:'fajr',name:PRAYER_NAMES.fajr,t:prayerTimes[API_KEYS.fajr],min:getMinutes(prayerTimes[API_KEYS.fajr])};
}

/* ══════════════════════════════════════
   COUNTDOWN (FIXED — runs every second)
══════════════════════════════════════ */
function startCountdown() {
  if(countdownTimer) { clearInterval(countdownTimer); countdownTimer=null; }
  if(!prayerTimes) return;
  updateCountdown();
  countdownTimer = setInterval(updateCountdown, 1000);
}
function updateCountdown() {
  const next = getNextPrayer();
  if(!next) { const cd=document.getElementById('countdown'); if(cd) cd.textContent='--:--:--'; return; }
  const now = new Date();
  const nowSec = now.getHours()*3600+now.getMinutes()*60+now.getSeconds();
  let target = next.min*60;
  if(target<=nowSec) target+=86400;
  const diff = target-nowSec;
  const h=Math.floor(diff/3600), m=Math.floor((diff%3600)/60), s=diff%60;
  const pad=n=>String(n).padStart(2,'0');
  const str=`${pad(h)}:${pad(m)}:${pad(s)}`;
  const cd=document.getElementById('countdown'); if(cd&&cd.textContent!==str) cd.textContent=str;
  const nn=document.getElementById('nextPrayerName'); if(nn&&nn.textContent!==next.name) nn.textContent=next.name;
  const nt=document.getElementById('nextPrayerTime'); const t12=to12h(next.t); if(nt&&nt.textContent!==t12) nt.textContent=t12;
}

/* ══════════════════════════════════════
   TIMERS
══════════════════════════════════════ */
function clearTimers() {
  notifTimers.forEach(clearTimeout); notifTimers=[];
}
function stopAllTimers() {
  clearTimers();
  if(countdownTimer){ clearInterval(countdownTimer); countdownTimer=null; }
}

/* ══════════════════════════════════════
   NOTIFICATIONS
══════════════════════════════════════ */
function scheduleNotifications() {
  clearTimers();
  if(!settings.notifications||!prayerTimes) return;
  if(!('Notification' in window)||Notification.permission!=='granted') return;
  PRAYER_KEYS.forEach(k => {
    const tStr=prayerTimes[API_KEYS[k]]; if(!tStr) return;
    const [h,m]=tStr.split(':').map(Number);
    const now=new Date();
    const target=new Date(now.getFullYear(),now.getMonth(),now.getDate(),h,m,0);
    const diff=target-now;
    if(diff>0) notifTimers.push(setTimeout(()=>new Notification('🌙 مداومة',{body:`حان وقت صلاة ${PRAYER_NAMES[k]}`,tag:k}),diff));
  });
}

/* ══════════════════════════════════════
   FETCH PRAYER TIMES
══════════════════════════════════════ */
function fetchPrayerTimes(cb) {
  const d=new Date();
  const dd=String(d.getDate()).padStart(2,'0');
  const mm=String(d.getMonth()+1).padStart(2,'0');
  const yyyy=d.getFullYear();
  const method=settings.calcMethod||'5';
  const url=(userLat&&userLng)
    ?`https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${userLat}&longitude=${userLng}&method=${method}`
    :`https://api.aladhan.com/v1/timingsByCity/${dd}-${mm}-${yyyy}?city=${encodeURIComponent(currentUser?.city||'Cairo')}&country=&method=${method}`;
  const fallback={Fajr:'04:52',Dhuhr:'12:10',Asr:'15:38',Maghrib:'18:24',Isha:'19:48'};
  fetch(url)
    .then(r=>{if(!r.ok) throw new Error(); return r.json();})
    .then(data=>{
      if(data.code===200&&data.data?.timings) prayerTimes=data.data.timings;
      else prayerTimes=fallback; cb();
    })
    .catch(()=>{prayerTimes=fallback; cb();});
}

/* ══════════════════════════════════════
   LOCATION
══════════════════════════════════════ */
function askLocation(cb) {
  if(locationAsked){cb();return;} locationAsked=true;
  if(!navigator.geolocation){cb();return;}
  navigator.geolocation.getCurrentPosition(
    pos=>{
      userLat=pos.coords.latitude; userLng=pos.coords.longitude;
      fetch(`https://nominatim.openstreetmap.org/reverse?lat=${userLat}&lon=${userLng}&format=json`)
        .then(r=>r.json())
        .then(data=>{
          const city=data.address?.city||data.address?.town||data.address?.village||data.address?.state||'القاهرة';
          if(currentUser){currentUser.city=city;LS.set('madawama_session',currentUser);}
          if(userData){userData.city=city;saveUserData();}
          const el=document.getElementById('cityName'); if(el) el.textContent=city;
          const ci=document.getElementById('cityInput'); if(ci) ci.value=city;
          const lb=document.getElementById('locBanner');
          if(lb){document.getElementById('locBannerText').textContent=`📍 موقعك: ${city} — المواقيت دقيقة`;lb.classList.add('show');}
        }).catch(()=>{}).finally(cb);
    },
    ()=>cb(),{timeout:6000,enableHighAccuracy:false}
  );
}

/* ══════════════════════════════════════
   AUTH
══════════════════════════════════════ */
function hashPass(p) {
  let h=0;
  for(let i=0;i<p.length;i++){h=((h<<5)-h)+p.charCodeAt(i);h|=0;}
  return 'h'+Math.abs(h).toString(36);
}
function defaultUserData() {
  return {name:currentUser?.name||'مستخدم',city:currentUser?.city||'القاهرة',points:0,streak:0,totalPrayed:0,prayers:{},lastActiveDate:'',longestStreak:0};
}
function saveUserData() { if(currentUser) LS.set('madawama_data_'+currentUser.uid,userData); }
function saveSettings() { if(currentUser) LS.set('madawama_settings_'+currentUser.uid,settings); }

window.registerUser = function() {
  const btn=document.getElementById('regBtn');
  const name=document.getElementById('regName').value.trim();
  const email=document.getElementById('regEmail').value.trim().toLowerCase();
  const pass=document.getElementById('regPass').value;
  const city=document.getElementById('regCity').value.trim()||'القاهرة';
  clearAuthMsg();
  if(!name)  return showAuthMsg('من فضلك ادخل اسمك الكريم','error');
  if(!email.includes('@')) return showAuthMsg('إيميل غير صحيح','error');
  if(pass.length<6) return showAuthMsg('كلمة المرور 6 أحرف على الأقل','error');
  const accounts=LS.get('madawama_accounts')||{};
  if(accounts[email]) return showAuthMsg('هذا الإيميل مسجّل بالفعل — سجّل الدخول','error');
  btn.disabled=true; btn.textContent='جاري الإنشاء...';
  const uid='u_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  accounts[email]={uid,name,email,city,passHash:hashPass(pass)};
  LS.set('madawama_accounts',accounts);
  currentUser={uid,name,email,city};
  userData=defaultUserData(); settings={notifications:false,calcMethod:'5'};
  LS.set('madawama_session',currentUser); saveUserData(); saveSettings();
  showAuthMsg('تم إنشاء حسابك! 🌙 جاري التحميل...','success');
  setTimeout(()=>{showLoader('مرحباً '+name+' 🌙');loadTodayPrayers();askLocation(()=>fetchPrayerTimes(()=>{hideLoader();showApp();}));},800);
};

window.loginUser = function() {
  const btn=document.getElementById('loginBtn');
  const email=document.getElementById('loginEmail').value.trim().toLowerCase();
  const pass=document.getElementById('loginPass').value;
  clearAuthMsg();
  if(!email||!pass) return showAuthMsg('من فضلك ادخل الإيميل وكلمة المرور','error');
  const accounts=LS.get('madawama_accounts')||{};
  const acc=accounts[email];
  if(!acc) return showAuthMsg('لا يوجد حساب بهذا الإيميل — أنشئ حساباً جديداً','error');
  if(acc.passHash!==hashPass(pass)) return showAuthMsg('كلمة المرور غير صحيحة','error');
  btn.disabled=true; btn.textContent='جاري الدخول...';
  currentUser={uid:acc.uid,name:acc.name,email:acc.email,city:acc.city};
  userData=LS.get('madawama_data_'+acc.uid)||defaultUserData();
  settings=LS.get('madawama_settings_'+acc.uid)||{notifications:false,calcMethod:'5'};
  LS.set('madawama_session',currentUser);
  loadTodayPrayers(); checkAndResetStreak();
  showLoader('مرحباً '+currentUser.name+' 🌙');
  askLocation(()=>fetchPrayerTimes(()=>{hideLoader();showApp();}));
};

// logoutUser = alias for nav button compatibility
window.logoutUser = function() { confirmLogout(); };

function confirmLogout() {
  showConfirm('🚪','تسجيل الخروج','هل أنت متأكد من الخروج؟ ستبقى بياناتك محفوظة',false,()=>{
    stopAllTimers();
    LS.del('madawama_session');
    currentUser=null; userData=null;
    prayers={fajr:false,dhuhr:false,asr:false,maghrib:false,isha:false};
    donePrayers=0; locationAsked=false; prayerTimes=null;
    document.getElementById('appContainer').style.display='none';
    showAuth();
  });
}
window.confirmLogout=confirmLogout;

window.switchAuthTab=function(tab){
  document.querySelectorAll('.auth-tab').forEach((x,i)=>x.classList.toggle('active',(tab==='login')?(i===0):(i===1)));
  document.querySelectorAll('.auth-form').forEach(x=>x.classList.remove('active'));
  document.getElementById('form-'+tab).classList.add('active');
  clearAuthMsg();
  const lb=document.getElementById('loginBtn'); if(lb){lb.disabled=false;lb.textContent='دخول 🌙';}
  const rb=document.getElementById('regBtn');   if(rb){rb.disabled=false;rb.textContent='إنشاء الحساب 🌿';}
};
document.addEventListener('DOMContentLoaded',()=>{
  document.getElementById('loginPass')?.addEventListener('keydown',e=>{if(e.key==='Enter')loginUser();});
  document.getElementById('loginEmail')?.addEventListener('keydown',e=>{if(e.key==='Enter')loginUser();});
  document.getElementById('regPass')?.addEventListener('keydown',e=>{if(e.key==='Enter')registerUser();});
});

/* ══════════════════════════════════════
   STREAK
══════════════════════════════════════ */
function loadTodayPrayers() {
  const tp=userData?.prayers?.[todayKey()]||{};
  PRAYER_KEYS.forEach(k=>prayers[k]=tp[k]||false);
  donePrayers=PRAYER_KEYS.filter(k=>prayers[k]).length;
}
function checkAndResetStreak() {
  if(!userData) return;
  const last=userData.lastActiveDate, today=todayKey(), yesterday=yesterdayKey();
  if(last&&last!==today&&last!==yesterday){userData.streak=0;saveUserData();}
}

/* ══════════════════════════════════════
   MARK PRAYER
══════════════════════════════════════ */
window.markPrayer=function(id){
  if(prayers[id]) return;
  prayers[id]=true; donePrayers++;
  const earned=POINTS[id];
  let pts=(userData.points||0)+earned;
  let total=(userData.totalPrayed||0)+1;
  let streak=userData.streak||0;
  const today=todayKey();
  if(donePrayers===1&&userData.lastActiveDate!==today){
    const yesterday=yesterdayKey();
    streak=(userData.lastActiveDate===yesterday)?streak+1:1;
  }
  if(donePrayers===5){
    pts+=50;
    setTimeout(()=>{document.getElementById('completionOverlay').classList.add('show');launchConfetti();},400);
  } else {
    const msgs=[`تقبّل الله صلاتك! +${earned} نقطة ✨`,`أحسنت! ما شاء الله 🌿`,`بارك الله فيك! +${earned} نقطة 💚`,`جزاك الله خيراً 🌙`,`كل صلاة نور 🌟`];
    showToast(msgs[Math.floor(Math.random()*msgs.length)]);
  }
  if(navigator.vibrate) navigator.vibrate([30,10,30]);
  if(!userData.prayers) userData.prayers={};
  if(!userData.prayers[today]) userData.prayers[today]={};
  userData.prayers[today][id]=true; userData.points=pts; userData.totalPrayed=total;
  userData.streak=streak; userData.lastActiveDate=today;
  if(streak>(userData.longestStreak||0)) userData.longestStreak=streak;
  saveUserData();
  renderPrayerGrid(); updateStatsUI(pts,streak,total); updateProgress(); updateRing(); updateMissedAlert();
};

/* ══════════════════════════════════════
   RENDER PRAYERS
══════════════════════════════════════ */
function renderPrayerGrid(){
  const grid=document.getElementById('prayersGrid'); if(!grid) return;
  if(!prayerTimes){
    grid.innerHTML=`<div style="grid-column:1/-1;text-align:center;padding:20px;color:var(--text-muted);font-size:13px">🔄 جاري تحميل مواقيت الصلاة...</div>`;
    return;
  }
  const current=getCurrentPrayer();
  grid.innerHTML=PRAYER_KEYS.map(id=>{
    const isDone=prayers[id], isCurrent=(id===current)&&!isDone;
    const t=to12h(prayerTimes[API_KEYS[id]]);
    return `<div class="prayer-item ${isDone?'done':''} ${isCurrent?'current':''}"
      onclick="markPrayer('${id}')" role="button" tabindex="${isDone?-1:0}"
      aria-label="صلاة ${PRAYER_NAMES[id]} — ${t}${isDone?' (تم تسجيلها)':''}">
      <div class="prayer-check" aria-hidden="true">✓</div>
      <div class="prayer-name">${PRAYER_NAMES[id]}</div>
      <div class="prayer-time">${t}</div>
      <div class="prayer-dot" aria-hidden="true"></div>
    </div>`;
  }).join('');
  grid.querySelectorAll('.prayer-item:not(.done)').forEach(el=>{
    el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click();}});
  });
  const cn=document.getElementById('cityName'); if(cn) cn.textContent=currentUser?.city||'القاهرة';
}

function updateProgress(){
  const pct=Math.round(donePrayers/5*100);
  const fill=document.getElementById('progressBarFill'); if(fill) fill.style.width=pct+'%';
  const txt=document.getElementById('progressText');     if(txt)  txt.textContent=`صليت ${donePrayers} من 5`;
  const pctEl=document.getElementById('progressPct');    if(pctEl) pctEl.textContent=pct+'%';
}
function updateRing(){
  const ring=document.getElementById('ringFill'), num=document.getElementById('ringNum');
  if(ring){const r=46,c=2*Math.PI*r,offset=c-(donePrayers/5)*c;ring.style.strokeDasharray=c;ring.style.strokeDashoffset=offset;}
  if(num) num.textContent=donePrayers;
}
function updateMissedAlert(){
  const alert=document.getElementById('missedAlert'); if(!alert||!prayerTimes) return;
  const now=getNowMinutes();
  const missed=PRAYER_KEYS.filter(k=>!prayers[k]&&getMinutes(prayerTimes[API_KEYS[k]])<now);
  if(missed.length>0&&donePrayers<5){
    document.getElementById('missedAlertTitle').textContent=`فاتتك ${missed.length} صلاة`;
    document.getElementById('missedAlertText').textContent=missed.map(k=>PRAYER_NAMES[k]).join('، ');
    alert.classList.add('show');
  } else {alert.classList.remove('show');}
}

/* ══════════════════════════════════════
   STATS UI
══════════════════════════════════════ */
function animNum(el,target){
  if(!el) return;
  const start=parseInt(el.textContent.replace(/\D/g,''))||0;
  if(start===target){el.textContent=target.toLocaleString('ar-EG');return;}
  const dur=550,t0=performance.now();
  function step(now){const t=Math.min((now-t0)/dur,1),e=1-Math.pow(1-t,3);el.textContent=Math.round(start+(target-start)*e).toLocaleString('ar-EG');if(t<1) requestAnimationFrame(step);}
  requestAnimationFrame(step);
}
function updateStatsUI(pts,streak,total){
  animNum(document.getElementById('totalPoints'),pts);
  animNum(document.getElementById('streakNum'),streak);
  animNum(document.getElementById('totalPrayers'),total);
  animNum(document.getElementById('dashStreak'),streak);
  animNum(document.getElementById('dashPoints'),pts);
  const lvl=getLevel(pts);
  const le=document.getElementById('levelEmoji'); if(le) le.textContent=lvl.emoji;
  const lt=document.getElementById('levelTitle'); if(lt) lt.textContent=`المستوى ${lvl.level} — ${lvl.title}`;
  const lb=document.getElementById('levelBadge'); if(lb) lb.textContent=lvl.badge;
  const pct=lvl.next===99999?100:Math.min(100,Math.round((pts-lvl.base)/(lvl.next-lvl.base)*100));
  const xf=document.getElementById('xpFill'); if(xf) xf.style.width=pct+'%';
  const xt=document.getElementById('xpText'); if(xt) xt.textContent=lvl.next===99999?'أعلى مستوى! 🏆':`${pts.toLocaleString('ar-EG')} / ${lvl.next.toLocaleString('ar-EG')} نقطة`;
}

/* ══════════════════════════════════════
   DAILY CONTENT
══════════════════════════════════════ */
function showDailyContent(){
  const day=Math.floor((new Date()-new Date(new Date().getFullYear(),0,0))/86400000);
  const ayah=AYAT[day%AYAT.length], hadith=AHADITH[day%AHADITH.length];
  const at=document.getElementById('ayahText');   if(at) at.textContent=ayah.text;
  const as=document.getElementById('ayahSrc');    if(as) as.textContent=ayah.src;
  const ht=document.getElementById('hadithText'); if(ht) ht.textContent=hadith.text;
  const hs=document.getElementById('hadithSrc');  if(hs) hs.textContent=hadith.src;
}

/* ══════════════════════════════════════
   SHOW APP
══════════════════════════════════════ */
function showApp(){
  document.getElementById('authScreen').classList.remove('show');
  document.getElementById('authScreen').style.display='none';
  document.getElementById('appContainer').style.display='block';
  document.getElementById('loaderScreen').style.display='none';
  const name=currentUser?.name||'مستخدم';
  ['welcomeName','levelUserName'].forEach(id=>{const el=document.getElementById(id);if(el) el.textContent=name;});
  const av=document.getElementById('navAvatar'); if(av) av.textContent=name.charAt(0);
  const ci=document.getElementById('cityInput'); if(ci) ci.value=currentUser?.city||'القاهرة';
  const nt=document.getElementById('notifToggle'); if(nt) nt.classList.toggle('on',settings.notifications);
  const si=document.getElementById('settingUserInfo'); if(si) si.textContent=`${name} — ${currentUser?.email||''}`;
  const cm=document.getElementById('calcMethod'); if(cm) cm.value=settings.calcMethod||'5';
  showHijriDate(); showDailyContent();
  updateStatsUI(userData.points||0,userData.streak||0,userData.totalPrayed||0);
  renderPrayerGrid(); updateProgress(); updateRing(); updateMissedAlert();
  startCountdown(); scheduleNotifications();
  showPage('home',true);
}
window.hideCompletion=function(){ document.getElementById('completionOverlay').classList.remove('show'); };

/* ══════════════════════════════════════
   DASHBOARD
══════════════════════════════════════ */
function buildDashboard(){
  buildWeek(); buildCal(); buildPrayerStats(); buildTip(); buildBadges('dashBadges');
  animNum(document.getElementById('dashStreak'),userData.streak||0);
  animNum(document.getElementById('dashPoints'),userData.points||0);
}
function buildWeek(){
  const grid=document.getElementById('weekGrid'); if(!grid) return;
  const dayNames=['أحد','اثن','ثلاث','أرب','خمس','جمع','سبت'];
  const today=new Date().getDay(); grid.innerHTML='';
  for(let i=0;i<7;i++){
    const d=new Date(); d.setDate(d.getDate()-(today-i));
    const key=dateKey(d);
    const count=i<=today?PRAYER_KEYS.filter(k=>(userData?.prayers?.[key]||{})[k]).length:null;
    const type=count===null?'missed':count===5?'full':count>0?'partial':'missed';
    grid.innerHTML+=`<div class="week-day ${type} ${i===today?'today':''}" title="${count!==null?count+'/5':'—'}">
      <span style="font-size:9px;color:var(--text-faint)">${dayNames[i]}</span>
      <span style="font-size:10px">${count!==null?count+'/5':'–'}</span>
    </div>`;
  }
}
function buildCal(){
  const grid=document.getElementById('calGrid'); if(!grid) return;
  grid.innerHTML='';
  for(let i=29;i>=0;i--){
    const d=new Date(); d.setDate(d.getDate()-i);
    const key=dateKey(d);
    const count=PRAYER_KEYS.filter(k=>(userData?.prayers?.[key]||{})[k]).length;
    const type=i===0?(count===5?'full':count>0?'partial':'today-mark'):(count===5?'full':count>2?'partial':'empty');
    grid.innerHTML+=`<div class="cal-day ${type}" title="${d.getDate()}/${d.getMonth()+1} — ${count}/5">${d.getDate()}</div>`;
  }
}
function buildPrayerStats(){
  const el=document.getElementById('prayerStatBars'); if(!el) return;
  if(!userData?.prayers||Object.keys(userData.prayers).length===0){el.innerHTML='<div style="color:var(--text-faint);font-size:13px;padding:8px 0">لا توجد بيانات بعد — ابدأ بتسجيل صلاتك</div>';return;}
  const counts={fajr:0,dhuhr:0,asr:0,maghrib:0,isha:0}; let days=0;
  Object.values(userData.prayers).forEach(dp=>{days++;PRAYER_KEYS.forEach(k=>{if(dp[k]) counts[k]++;});});
  el.innerHTML=PRAYER_KEYS.map(k=>{
    const pct=Math.round(counts[k]/days*100);
    const cls=pct>=70?'high':pct>=40?'mid':'low';
    const color=pct>=70?'var(--green)':pct>=40?'var(--gold)':'var(--red)';
    return `<div class="psb-row"><span class="psb-label">${PRAYER_NAMES[k]}</span><div class="psb-track"><div class="psb-fill ${cls}" style="width:${pct}%"></div></div><span class="psb-pct" style="color:${color}">${pct}%</span></div>`;
  }).join('');
}
function buildTip(){
  const el=document.getElementById('dashTip'),text=document.getElementById('dashTipText');
  if(!el||!text||!userData?.prayers) return;
  const counts={fajr:0,dhuhr:0,asr:0,maghrib:0,isha:0}; let days=0;
  Object.values(userData.prayers).forEach(dp=>{days++;PRAYER_KEYS.forEach(k=>{if(dp[k]) counts[k]++;});});
  if(days<3){el.style.display='none';return;}
  const weakest=PRAYER_KEYS.reduce((a,b)=>counts[a]<=counts[b]?a:b);
  const tips={fajr:'الفجر أصعب الصلوات — جرّب تضبط منبهاً قبل الأذان بـ 15 دقيقة ونيّ النوم مبكراً 🌅',dhuhr:'الظهر وقت الانشغال — ضبّط تنبيهاً وخصّص 10 دقائق من وقت الاستراحة 🕛',asr:'العصر يفوت في غمرة الانشغال — اربطها بعادة يومية كشرب القهوة ☀️',maghrib:'المغرب وقتها قصير — ابدأ التحضّر قبل الأذان حتى لا تفوتك 🌅',isha:'العشاء وقت الراحة — اجعلها آخر ما تفعله قبل النوم 🌙'};
  text.textContent=tips[weakest]; el.style.display='block';
}

/* ══════════════════════════════════════
   BADGES
══════════════════════════════════════ */
function getBadgesList(){
  const pd=userData?.prayers||{}, totalP=userData?.totalPrayed||0, streak=userData?.streak||0;
  const longest=userData?.longestStreak||streak, pts=userData?.points||0;
  const fullDays=Object.values(pd).filter(d=>PRAYER_KEYS.filter(k=>d[k]).length===5).length;
  let fajrStreak=0; const tmp=new Date();
  for(let i=0;i<30;i++){const key=dateKey(tmp);if((pd[key]||{}).fajr)fajrStreak++;else break;tmp.setDate(tmp.getDate()-1);}
  return [
    {icon:'🌱',name:'المبتدئ',  desc:'أول صلاة',        earned:totalP>=1},
    {icon:'📿',name:'المداوم',  desc:'50 صلاة',          earned:totalP>=50},
    {icon:'⭐',name:'المجتهد', desc:'100 صلاة',         earned:totalP>=100},
    {icon:'🔥',name:'الستريك', desc:'7 أيام متتالية',   earned:longest>=7},
    {icon:'🏆',name:'الأبطال', desc:'30 يوم متتالي',    earned:longest>=30},
    {icon:'🌅',name:'فجريّ',  desc:'7 أيام فجر',        earned:fajrStreak>=7},
    {icon:'💫',name:'الكامل',  desc:'يوم كامل',          earned:fullDays>=1},
    {icon:'🌙',name:'الخاشع',  desc:'1000 نقطة',        earned:pts>=1000},
  ];
}
function buildBadges(containerId){
  const el=document.getElementById(containerId); if(!el) return;
  el.innerHTML=getBadgesList().map(b=>`<div class="badge-item ${b.earned?'earned':'locked'}" title="${b.desc}"><span class="badge-icon">${b.icon}</span><span>${b.name}</span></div>`).join('');
}

/* ══════════════════════════════════════
   QURAN
══════════════════════════════════════ */
window.switchQuranTab=function(tab,el){
  document.querySelectorAll('.qtab').forEach(x=>x.classList.remove('active'));
  el.classList.add('active'); curQuranTab=tab; renderQuranList(tab);
};
function renderQuranList(tab){
  const list=document.getElementById('quranList'); if(!list) return;
  list.innerHTML='';
  if(tab==='ayat'){
    AYAT_CONTENT.forEach(v=>{list.innerHTML+=`<div class="verse-card"><div class="verse-arabic">${v.arabic}</div><div class="verse-trans">${v.trans}</div><div class="verse-ref">${v.ref}</div></div>`;});
  } else if(tab==='hadith'){
    HADITH_CONTENT.forEach(h=>{list.innerHTML+=`<div class="hadith-big"><div class="hadith-narr">${h.narr}</div><div class="hadith-main">${h.text}</div><div class="hadith-ref">${h.ref}</div></div>`;});
  } else if(tab==='dua'){
    DUA_CONTENT.forEach(d=>{list.innerHTML+=`<div class="verse-card"><div style="font-size:13px;color:rgba(74,222,128,0.7);margin-bottom:10px;font-weight:700">${d.title}</div><div class="verse-arabic" style="font-size:17px">${d.text}</div><div class="verse-ref">${d.ref}</div></div>`;});
  }
}

/* ══════════════════════════════════════
   AZKAR
══════════════════════════════════════ */
function loadAzkarState(){
  const saved=LS.get('madawama_azkar_'+currentUser?.uid)||{};
  const todayK=todayKey();
  if(saved.date!==todayK){ azkarDone={morning:AZKAR_DATA.morning.map(()=>0),evening:AZKAR_DATA.evening.map(()=>0)}; }
  else azkarDone=saved.state;
  if(!azkarDone.morning) azkarDone.morning=AZKAR_DATA.morning.map(()=>0);
  if(!azkarDone.evening) azkarDone.evening=AZKAR_DATA.evening.map(()=>0);
}
function saveAzkarState(){
  LS.set('madawama_azkar_'+currentUser?.uid,{date:todayKey(),state:azkarDone});
}
window.switchAzkarTab=function(tab,el){
  document.querySelectorAll('.azkar-tab').forEach(x=>x.classList.remove('active'));
  el.classList.add('active'); curAzkarTab=tab; renderAzkarList();
};
window.resetAzkar=function(){
  showConfirm('🔄','إعادة تعيين الأذكار','هل تريد إعادة تعيين عدّاد الأذكار؟',false,()=>{
    azkarDone.morning=AZKAR_DATA.morning.map(()=>0);
    azkarDone.evening=AZKAR_DATA.evening.map(()=>0);
    saveAzkarState(); renderAzkarList(); showToast('✅ تم إعادة تعيين الأذكار');
  });
};
window.zikrTap=function(idx){
  const list=AZKAR_DATA[curAzkarTab];
  const needed=list[idx].count;
  const cur=azkarDone[curAzkarTab][idx]||0;
  if(cur>=needed) return;
  azkarDone[curAzkarTab][idx]=cur+1;
  saveAzkarState();
  if(navigator.vibrate) navigator.vibrate(20);
  renderAzkarList();
  if(azkarDone[curAzkarTab][idx]>=needed) showToast('✅ أتممت هذا الذكر 🌙');
};
function renderAzkarList(){
  const list=document.getElementById('azkarList'); if(!list) return;
  const data=AZKAR_DATA[curAzkarTab];
  list.innerHTML=data.map((z,i)=>{
    const done=azkarDone[curAzkarTab]?.[i]||0;
    const needed=z.count;
    const isDone=done>=needed;
    const pct=Math.min(100,Math.round(done/needed*100));
    return `<div class="zikr-card ${isDone?'done':''}">
      <div class="zikr-arabic">${z.arabic}</div>
      ${z.trans?`<div class="zikr-trans">${z.trans}</div>`:''}
      <div class="zikr-footer">
        <span class="zikr-ref">${z.ref}</span>
        <div class="zikr-counter-wrap">
          <span class="zikr-count-display">${done} / ${needed}</span>
          <button class="zikr-btn ${isDone?'done-btn':''}" onclick="zikrTap(${i})">${isDone?'✅ تم':'اضغط'}</button>
        </div>
      </div>
      <div class="zikr-progress-bar"><div class="zikr-progress-fill" style="width:${pct}%"></div></div>
    </div>`;
  }).join('');
}

/* ══════════════════════════════════════
   TASBIH
══════════════════════════════════════ */
function initTasbih(){
  const saved=LS.get('madawama_tasbih_'+currentUser?.uid)||{};
  if(saved.date===todayKey()){tasbihIdx=saved.idx||0;tasbihCurrent=saved.current||0;tasbihSessions=saved.sessions||0;}
  else {tasbihIdx=0;tasbihCurrent=0;tasbihSessions=0;}
  renderTasbihOptions(); renderTasbihCounter();
}
function saveTasbih(){
  LS.set('madawama_tasbih_'+currentUser?.uid,{date:todayKey(),idx:tasbihIdx,current:tasbihCurrent,sessions:tasbihSessions});
}
function renderTasbihOptions(){
  const wrap=document.getElementById('tasbihOptions'); if(!wrap) return;
  wrap.innerHTML=TASBIH_LIST.map((t,i)=>`<button class="tasbih-opt ${i===tasbihIdx?'active':''}" onclick="selectTasbih(${i})">${t.label}</button>`).join('');
}
window.selectTasbih=function(i){
  tasbihIdx=i; tasbihCurrent=0;
  renderTasbihOptions(); renderTasbihCounter(); saveTasbih();
};
window.tasbihTap=function(){
  const target=TASBIH_LIST[tasbihIdx].target;
  if(tasbihCurrent>=target) return;
  tasbihCurrent++;
  if(navigator.vibrate) navigator.vibrate(15);
  // bump animation
  const el=document.getElementById('tasbihCount');
  if(el){el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump');setTimeout(()=>el.classList.remove('bump'),200);}
  if(tasbihCurrent>=target){
    tasbihSessions++;
    const banner=document.getElementById('tasbihCompletedBanner');
    if(banner) banner.classList.add('show');
    const sub=document.getElementById('tasbihCompletedSub');
    if(sub) sub.textContent=`أتممت ${tasbihSessions} جلسة اليوم`;
    showToast(`✅ ${TASBIH_LIST[tasbihIdx].label} — اكتملت! 🌙`);
  }
  renderTasbihCounter(); saveTasbih();
};
window.resetTasbih=function(){
  tasbihCurrent=0;
  const banner=document.getElementById('tasbihCompletedBanner');
  if(banner) banner.classList.remove('show');
  renderTasbihCounter(); saveTasbih();
};
window.tasbihUndo=function(){
  if(tasbihCurrent>0){
    tasbihCurrent--;
    const banner=document.getElementById('tasbihCompletedBanner');
    if(banner) banner.classList.remove('show');
    renderTasbihCounter(); saveTasbih();
  }
};
function renderTasbihCounter(){
  const t=TASBIH_LIST[tasbihIdx];
  const pct=Math.min(100,Math.round(tasbihCurrent/t.target*100));
  const pd=document.getElementById('tasbihPhraseDisplay'); if(pd) pd.textContent=t.phrase;
  const ct=document.getElementById('tasbihCount');         if(ct) ct.textContent=tasbihCurrent;
  const ti=document.getElementById('tasbihTargetInfo');    if(ti) ti.textContent=`من ${t.target}`;
  const pf=document.getElementById('tasbihProgressFill');  if(pf) pf.style.width=pct+'%';
  const ss=document.getElementById('tasbihTotalSessions'); if(ss) ss.textContent=tasbihSessions>0?`أتممت ${tasbihSessions} جلسة اليوم 🌙`:'';
}

/* ══════════════════════════════════════
   ASMA UL HUSNA
══════════════════════════════════════ */
function renderAsmaGrid(data){
  const grid=document.getElementById('asmaGrid'); if(!grid) return;
  if(data.length===0){grid.innerHTML='<div style="text-align:center;color:var(--text-faint);padding:40px;grid-column:1/-1">لا توجد نتائج</div>';return;}
  grid.innerHTML=data.map(a=>`<div class="asma-card">
    <div class="asma-num">${a.num}</div>
    <div class="asma-arabic">${a.arabic}</div>
    <div class="asma-name">${a.name}</div>
    <div class="asma-meaning">${a.meaning}</div>
  </div>`).join('');
}
window.filterAsma=function(val){
  const q=val.trim().toLowerCase();
  const filtered=q?ASMA_DATA.filter(a=>a.name.includes(val.trim())||a.meaning.includes(val.trim())||String(a.num).includes(q)):ASMA_DATA;
  renderAsmaGrid(filtered);
};

/* ══════════════════════════════════════
   CHALLENGES
══════════════════════════════════════ */
function buildChallenges(){
  const el=document.getElementById('challengeList'); if(!el) return;
  const pd=userData?.prayers||{};
  let fajrStreak=0; const tmp=new Date();
  for(let i=0;i<30;i++){if((pd[dateKey(tmp)]||{}).fajr)fajrStreak++;else break;tmp.setDate(tmp.getDate()-1);}
  const fullDays=Object.values(pd).filter(d=>PRAYER_KEYS.filter(k=>d[k]).length===5).length;
  const totalP=userData?.totalPrayed||0, streak=userData?.streak||0;
  const longest=userData?.longestStreak||streak, pts=userData?.points||0;
  const challenges=[
    {icon:'🌅',cls:'c-gold',  title:'أسبوع الفجر الذهبي',desc:'صلّ الفجر 7 أيام متتالية',        prog:Math.min(fajrStreak,7),  total:7,   reward:'⭐ 200 نقطة + شارة فجريّ'},
    {icon:'🌿',cls:'c-green', title:'شهر من المحافظة',   desc:'أتمم الفروض الخمسة 30 يوماً',     prog:Math.min(fullDays,30),   total:30,  reward:'⭐ 500 نقطة + لقب الخاشع'},
    {icon:'📿',cls:'c-blue',  title:'مئة صلاة',          desc:'سجّل 100 صلاة',                   prog:Math.min(totalP,100),    total:100, reward:'⭐ 300 نقطة + شارة المجتهد'},
    {icon:'🔥',cls:'c-gold',  title:'عشرة أيام متتالية', desc:'حافظ على الستريك 10 أيام',         prog:Math.min(streak,10),     total:10,  reward:'⭐ 150 نقطة'},
    {icon:'🏆',cls:'c-purple',title:'أطول استمرار',      desc:'ابلغ ستريك 30 يوماً',              prog:Math.min(longest,30),    total:30,  reward:'⭐ 400 نقطة + شارة الأبطال'},
    {icon:'⭐',cls:'c-blue',  title:'ألف نقطة',          desc:'اكسب 1000 نقطة إجمالاً',          prog:Math.min(pts,1000),      total:1000,reward:'🌙 ترقية للمستوى المتقدم'},
    {icon:'☀️',cls:'c-green', title:'يوم كامل',          desc:'أتمم الصلوات الخمس يوماً واحداً', prog:Math.min(fullDays,1),    total:1,   reward:'⭐ 50 نقطة إضافية'},
    {icon:'🌙',cls:'c-purple',title:'خمسمائة صلاة',      desc:'سجّل 500 صلاة',                   prog:Math.min(totalP,500),    total:500, reward:'🏆 شارة الولي الذهبية'},
  ];
  el.innerHTML=challenges.map(c=>{
    const pct=Math.round(c.prog/c.total*100), done=c.prog>=c.total;
    return `<div class="ch-card ${done?'done':''}">
      <div class="ch-icon ${c.cls}">${c.icon}</div>
      <div class="ch-info">
        <div class="ch-title">${c.title}${done?' ✅':''}</div>
        <div class="ch-desc">${c.desc}</div>
        <div class="ch-prog-bg"><div class="ch-prog-fill" style="width:${pct}%"></div></div>
        <div class="ch-reward">${c.reward}</div>
      </div>
      <div class="ch-count ${done?'done':''}">${c.prog}/${c.total}</div>
    </div>`;
  }).join('');
}

/* ══════════════════════════════════════
   SETTINGS ACTIONS
══════════════════════════════════════ */
window.toggleNotif=async function(){
  if(!('Notification' in window)){showToast('متصفحك لا يدعم الإشعارات');return;}
  if(!settings.notifications){
    const perm=await Notification.requestPermission();
    if(perm!=='granted'){showToast('❌ لم يُسمح بالإشعارات — راجع إعدادات المتصفح');return;}
    settings.notifications=true; scheduleNotifications(); showToast('✅ تم تفعيل تنبيهات الصلاة');
  } else {
    settings.notifications=false; clearTimers(); showToast('🔕 تم إيقاف التنبيهات');
  }
  const nt=document.getElementById('notifToggle'); if(nt) nt.classList.toggle('on',settings.notifications);
  saveSettings();
};
window.saveCity=function(){
  const v=document.getElementById('cityInput').value.trim();
  if(!v){showToast('من فضلك ادخل اسم المدينة');return;}
  if(currentUser){currentUser.city=v;LS.set('madawama_session',currentUser);}
  if(userData){userData.city=v;saveUserData();}
  const cn=document.getElementById('cityName'); if(cn) cn.textContent=v;
  showToast('✅ تم الحفظ — جاري تحديث المواقيت...');
  userLat=null; userLng=null;
  fetchPrayerTimes(()=>{renderPrayerGrid();startCountdown();scheduleNotifications();updateMissedAlert();});
};
window.saveCalcMethod=function(){
  settings.calcMethod=document.getElementById('calcMethod').value; saveSettings();
  fetchPrayerTimes(()=>{renderPrayerGrid();startCountdown();scheduleNotifications();showToast('✅ تم تحديث طريقة الحساب');});
};
// resetToday — called from old nav button
window.resetToday=function(){ confirmReset(); };
function confirmReset(){
  showConfirm('🗑️','مسح سجل اليوم','هل تريد مسح صلوات اليوم؟ لن تُستعاد النقاط.',true,()=>{
    prayers={fajr:false,dhuhr:false,asr:false,maghrib:false,isha:false}; donePrayers=0;
    if(userData?.prayers) delete userData.prayers[todayKey()];
    saveUserData(); renderPrayerGrid(); updateProgress(); updateRing(); updateMissedAlert();
    showToast('🗑️ تم مسح سجل اليوم');
  });
}
window.confirmReset=confirmReset;
window.exportData=function(){
  if(!userData) return;
  const json=JSON.stringify({user:currentUser?.name,exported:new Date().toISOString(),points:userData.points,streak:userData.streak,longestStreak:userData.longestStreak,totalPrayed:userData.totalPrayed,prayers:userData.prayers},null,2);
  const blob=new Blob([json],{type:'application/json'});
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download=`madawama-${todayKey()}.json`; a.click(); URL.revokeObjectURL(url);
  showToast('✅ تم تصدير بياناتك');
};

/* ══════════════════════════════════════
   CONFIRM DIALOG
══════════════════════════════════════ */
let confirmCallback=null;
function showConfirm(icon,title,msg,isDanger,onYes){
  confirmCallback=onYes;
  document.getElementById('confirmIcon').textContent=icon;
  document.getElementById('confirmTitle').textContent=title;
  document.getElementById('confirmMsg').textContent=msg;
  const yesBtn=document.getElementById('confirmYes');
  yesBtn.className='confirm-yes'+(isDanger?' danger':'');
  yesBtn.onclick=()=>{closeConfirm();if(confirmCallback)confirmCallback();};
  document.getElementById('confirmDialog').classList.add('show');
}
window.closeConfirm=function(){document.getElementById('confirmDialog').classList.remove('show');};

/* ══════════════════════════════════════
   NAVIGATION
══════════════════════════════════════ */
const PAGE_NAMES=['home','dashboard','quran','azkar','tasbih','asma','challenges','settings'];
window.showPage=function(p,initial=false){
  document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(x=>x.classList.remove('active'));
  const el=document.getElementById('page-'+p); if(el) el.classList.add('active');
  const idx=PAGE_NAMES.indexOf(p);
  const navLinks=document.querySelectorAll('.nav-link');
  if(navLinks[idx]) navLinks[idx].classList.add('active');
  if(!initial){
    if(p==='dashboard')  buildDashboard();
    if(p==='challenges') buildChallenges();
    if(p==='quran')      renderQuranList(curQuranTab);
    if(p==='azkar')      {loadAzkarState();renderAzkarList();}
    if(p==='tasbih')     initTasbih();
    if(p==='asma')       renderAsmaGrid(ASMA_DATA);
    window.scrollTo({top:0,behavior:'smooth'});
  }
};

/* ══════════════════════════════════════
   SCREEN HELPERS
══════════════════════════════════════ */
function showLoader(msg='جاري التحميل...'){
  document.getElementById('loaderScreen').style.display='flex';
  document.getElementById('loaderScreen').classList.remove('fade-out');
  document.getElementById('loaderMsg').textContent=msg;
  document.getElementById('authScreen').style.display='none';
  document.getElementById('appContainer').style.display='none';
}
function hideLoader(){
  const el=document.getElementById('loaderScreen');
  el.classList.add('fade-out');
  setTimeout(()=>{el.style.display='none';el.classList.remove('fade-out');},500);
}
function showAuth(){
  document.getElementById('authScreen').style.display='flex';
  document.getElementById('authScreen').classList.add('show');
  document.getElementById('loaderScreen').style.display='none';
  document.getElementById('appContainer').style.display='none';
  const lb=document.getElementById('loginBtn'); if(lb){lb.disabled=false;lb.textContent='دخول 🌙';}
  const rb=document.getElementById('regBtn');   if(rb){rb.disabled=false;rb.textContent='إنشاء الحساب 🌿';}
}
let _toastTimer=null;
window.showToast=function(msg,duration=3200){
  const t=document.getElementById('toast');
  t.textContent=msg; t.classList.add('show');
  clearTimeout(_toastTimer); _toastTimer=setTimeout(()=>t.classList.remove('show'),duration);
};
function showAuthMsg(msg,type){const el=document.getElementById('authMsg');if(!el)return;el.textContent=msg;el.className='auth-msg '+type;el.style.display='block';}
function clearAuthMsg(){const el=document.getElementById('authMsg');if(el){el.style.display='none';el.textContent='';}}

/* ══════════════════════════════════════
   INIT
══════════════════════════════════════ */
function init(){
  showLoader('جاري التحميل...');
  const session=LS.get('madawama_session');
  if(session){
    currentUser=session;
    userData=LS.get('madawama_data_'+currentUser.uid)||defaultUserData();
    settings=LS.get('madawama_settings_'+currentUser.uid)||{notifications:false,calcMethod:'5'};
    if(!settings.calcMethod) settings.calcMethod='5';
    loadTodayPrayers(); checkAndResetStreak();
    askLocation(()=>fetchPrayerTimes(()=>{hideLoader();showApp();}));
  } else {
    hideLoader(); setTimeout(showAuth,200);
  }
}
window.addEventListener('DOMContentLoaded',init);

// Midnight refresh
setInterval(()=>{
  const n=new Date();
  if(n.getHours()===0&&n.getMinutes()===0&&n.getSeconds()<5){
    fetchPrayerTimes(()=>{renderPrayerGrid();updateMissedAlert();startCountdown();});
    loadTodayPrayers(); donePrayers=0; prayers={fajr:false,dhuhr:false,asr:false,maghrib:false,isha:false};
    updateProgress(); updateRing();
  }
},5000);

// Page Visibility — sync countdown when tab is visible again
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&currentUser&&prayerTimes){
    if(!countdownTimer) startCountdown(); else updateCountdown();
  }
});
window.addEventListener('focus',()=>{if(currentUser&&prayerTimes) updateCountdown();});

// Escape closes dialogs
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){closeConfirm();if(typeof hideCompletion==='function') hideCompletion();}
});