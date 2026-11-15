// ---------------------------------------------------------------------------
// i18n — translation tables for English / Gujarati / Hindi.
//
// WHY HAND-ROLLED, NOT i18n-js:
//   Three languages, all left-to-right, and no pluralisation rules to handle.
//   That is the entire requirement, so a ~30-line lookup with `{placeholder}`
//   interpolation covers it with zero runtime dependencies and zero Intl
//   dependency on Hermes. Swap to i18n-js or react-i18next the day we need
//   plurals or ICU message format.
//
// SCOPE OF THIS FILE:
//   The app shell only — tabs, Settings, Home, the journey bar, and the new
//   Key Dates screen. The content-heavy surfaces (the 24-step checklist, the
//   clause explanations) are deliberately NOT here: they are content that has
//   to be authored alongside the real dataset, not chrome.
//
// `Record<TranslationKey, string>` on gu/hi means TypeScript fails the build
// if a language is missing a key. That guard is the whole reason for the shape.
// ---------------------------------------------------------------------------

export type LocaleCode = 'en' | 'gu' | 'hi';

export interface LocaleOption {
  code: LocaleCode;
  /** The language's own name, always written in its own script. */
  native: string;
  /** English name, for cross-reference. */
  english: string;
}

export const LOCALES: LocaleOption[] = [
  { code: 'en', native: 'English', english: 'English' },
  { code: 'gu', native: 'ગુજરાતી', english: 'Gujarati' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi' },
];

export const LOCALE_CODES: LocaleCode[] = LOCALES.map((l) => l.code);

export const DEFAULT_LOCALE: LocaleCode = 'en';

const en = {
  // Tabs
  'tab.home': 'Home',
  'tab.history': 'History',
  'tab.settings': 'Settings',

  // Common
  'common.back': 'Back',
  'common.optional': 'optional',

  // Journey progress bar
  'journey.title': 'Your Sign-Safe Journey',
  'journey.label': 'Sign-Safe journey',
  'journey.allDone': "All steps complete — you're move-in ready.",
  'journey.startPrompt': 'Start by scanning your rental agreement.',
  'journey.stepsDone': '{done} of {total} steps done',
  'journey.next': 'Next: {title}',

  // Reading levels
  'level.teen.label': 'Simple',
  'level.teen.desc': 'Simple words and short sentences',
  'level.adult.label': 'Standard',
  'level.adult.desc': 'Plain language, no legal background needed',
  'level.senior.label': 'Extra Clear',
  'level.senior.desc': 'Extra clear wording that avoids dense numbers',

  // Settings
  'settings.readingLevel': 'Reading level',
  'settings.readingLevelSub':
    'Choose how simplified the explanations are across the app',
  'settings.language': 'Language',
  'settings.languageSub': 'Choose the language for the app',
  'settings.languageNote':
    'The agreement text itself is always shown in the language it was written in.',
  'settings.about': 'About NyayaSimplify',
  'settings.aboutBody':
    'NyayaSimplify helps tenants understand rental agreements by simplifying legal language, flagging risky clauses, and answering questions about your specific document.',
  'settings.disclaimer': 'Disclaimer',
  'settings.disclaimerBody':
    'This application is developed as part of an MSc IT academic project. The analysis provided is AI-assisted and should not be considered professional legal advice. Always consult a qualified legal professional for important decisions.',
  'settings.feedback': 'Send Feedback',
  'settings.version': 'Version 1.0.0',

  // Home
  'home.tagline': 'Understand your rental agreement before you sign',
  'home.disclaimerBanner':
    'This app helps you understand your rental agreement. It does not provide legal advice.',
  'home.getStarted': 'Get Started',
  'home.scanTitle': 'Scan Agreement',
  'home.scanDesc':
    'Point your camera at a rental agreement to read and simplify it',
  'home.uploadTitle': 'Upload PDF',
  'home.uploadDesc': 'Choose a rental agreement PDF file from your device',
  'home.historyTitle': 'View History',
  'home.historyDesc': 'Access your previously scanned agreements',
  'home.datesTitle': 'Key Dates',
  'home.datesDesc': 'Deadlines computed from your agreement',
  'home.bottomDisclaimer':
    'NyayaSimplify is an educational project built to help tenants understand rental agreements. All analysis is AI-assisted and should not replace professional legal consultation.',

  // Key Dates (deadline engine)
  'timeline.title': 'Key Dates',
  'timeline.subtitle': 'Computed from your agreement, not typed by hand',
  'timeline.agreementDate': 'Agreement date',
  'timeline.agreementDateHint':
    'The date the agreement was signed (YYYY-MM-DD). We default to the scan date.',
  'timeline.term': 'Term',
  'timeline.notice': 'Notice period',
  'timeline.noticeHint': 'From the notice clause in your agreement',
  'timeline.monthsUnit': 'months',
  'timeline.registrationDeadline': 'Registration window closes',
  'timeline.graceDeadline': 'Late registration limit (with fine)',
  'timeline.noticeDeadline': 'Give notice by',
  'timeline.endDate': 'Agreement ends',
  'timeline.daysLeft': '{days} days left',
  'timeline.overdue': '{days} days overdue',
  'timeline.today': 'Due today',
  'timeline.basisRegistration':
    'Registration Act, 1908 — s.23: present within 4 months of execution.',
  'timeline.basisEnd': 'Your term, counted from the agreement date.',
  'timeline.basisNotice': 'End date minus the notice period.',
  'timeline.empty':
    'Enter the agreement date and term to see your deadlines.',
  'timeline.notRequired':
    'Not required for your term (under 12 months) — registration is optional.',
  'timeline.disclaimer':
    'Dates are computed from the figures you enter and the statutory rule shown. They are a reminder, not a legal notice.',
} as const;

export type TranslationKey = keyof typeof en;

const gu: Record<TranslationKey, string> = {
  'tab.home': 'હોમ',
  'tab.history': 'ઇતિહાસ',
  'tab.settings': 'સેટિંગ્સ',

  'common.back': 'પાછળ',
  'common.optional': 'વૈકલ્પિક',

  'journey.title': 'તમારી સાઇન-સેફ યાત્રા',
  'journey.label': 'સાઇન-સેફ યાત્રા',
  'journey.allDone': 'બધા પગલાં પૂરાં — તમે રહેવા માટે તૈયાર છો.',
  'journey.startPrompt': 'તમારો ભાડા કરાર સ્કેન કરીને શરૂ કરો.',
  'journey.stepsDone': '{total} માંથી {done} પગલાં પૂરાં',
  'journey.next': 'આગળ: {title}',

  'level.teen.label': 'સરળ',
  'level.teen.desc': 'સરળ શબ્દો અને ટૂંકા વાક્યો',
  'level.adult.label': 'પ્રમાણભૂત',
  'level.adult.desc': 'સાદી ભાષા, કાનૂની જ્ઞાનની જરૂર નથી',
  'level.senior.label': 'વધુ સ્પષ્ટ',
  'level.senior.desc': 'વધુ સ્પષ્ટ શબ્દો, ગૂંચવણભરી સંખ્યાઓ ટાળે છે',

  'settings.readingLevel': 'વાંચન સ્તર',
  'settings.readingLevelSub':
    'એપમાં સમજૂતી કેટલી સરળ હોય તે પસંદ કરો',
  'settings.language': 'ભાષા',
  'settings.languageSub': 'એપ માટે ભાષા પસંદ કરો',
  'settings.languageNote':
    'કરારનું લખાણ જે ભાષામાં લખાયું હોય તે જ ભાષામાં દેખાશે.',
  'settings.about': 'NyayaSimplify વિશે',
  'settings.aboutBody':
    'NyayaSimplify ભાડૂતોને ભાડા કરાર સમજવામાં મદદ કરે છે — કાનૂની ભાષા સરળ બનાવીને, જોખમી કલમો દર્શાવીને અને તમારા દસ્તાવેજ વિશેના પ્રશ્નોના જવાબ આપીને.',
  'settings.disclaimer': 'અસ્વીકરણ',
  'settings.disclaimerBody':
    'આ એપ્લિકેશન MSc IT ના શૈક્ષણિક પ્રોજેક્ટના ભાગરૂપે બનાવવામાં આવી છે. આપવામાં આવેલું વિશ્લેષણ AI-સહાયિત છે અને તેને વ્યાવસાયિક કાનૂની સલાહ ગણવી ન જોઈએ. મહત્વના નિર્ણયો માટે હંમેશા લાયક કાનૂની નિષ્ણાતની સલાહ લો.',
  'settings.feedback': 'પ્રતિસાદ મોકલો',
  'settings.version': 'આવૃત્તિ 1.0.0',

  'home.tagline': 'સાઇન કરતા પહેલાં તમારો ભાડા કરાર સમજો',
  'home.disclaimerBanner':
    'આ એપ તમને ભાડા કરાર સમજવામાં મદદ કરે છે. તે કાનૂની સલાહ આપતી નથી.',
  'home.getStarted': 'શરૂ કરો',
  'home.scanTitle': 'કરાર સ્કેન કરો',
  'home.scanDesc':
    'ભાડા કરાર વાંચવા અને સરળ બનાવવા માટે કેમેરો તેના પર રાખો',
  'home.uploadTitle': 'PDF અપલોડ કરો',
  'home.uploadDesc': 'તમારા ડિવાઇસમાંથી ભાડા કરારની PDF ફાઇલ પસંદ કરો',
  'home.historyTitle': 'ઇતિહાસ જુઓ',
  'home.historyDesc': 'અગાઉ સ્કેન કરેલા કરારો જુઓ',
  'home.datesTitle': 'મુખ્ય તારીખો',
  'home.datesDesc': 'તમારા કરાર પરથી ગણતરી કરેલી સમયમર્યાદા',
  'home.bottomDisclaimer':
    'NyayaSimplify એ ભાડૂતોને ભાડા કરાર સમજવામાં મદદ કરવા બનાવેલો શૈક્ષણિક પ્રોજેક્ટ છે. બધું વિશ્લેષણ AI-સહાયિત છે અને તે વ્યાવસાયિક કાનૂની સલાહનો વિકલ્પ નથી.',

  'timeline.title': 'મુખ્ય તારીખો',
  'timeline.subtitle': 'તમારા કરાર પરથી ગણતરી કરેલી, હાથે લખેલી નહીં',
  'timeline.agreementDate': 'કરારની તારીખ',
  'timeline.agreementDateHint':
    'કરાર સાઇન થયો તે તારીખ (YYYY-MM-DD). અમે સ્કેનની તારીખ વાપરીએ છીએ.',
  'timeline.term': 'મુદત',
  'timeline.notice': 'નોટિસ સમયગાળો',
  'timeline.noticeHint': 'તમારા કરારની નોટિસ કલમમાંથી',
  'timeline.monthsUnit': 'મહિના',
  'timeline.registrationDeadline': 'નોંધણીની છેલ્લી તારીખ',
  'timeline.graceDeadline': 'મોડી નોંધણીની હદ (દંડ સાથે)',
  'timeline.noticeDeadline': 'નોટિસ આપવાની છેલ્લી તારીખ',
  'timeline.endDate': 'કરાર પૂરો થાય છે',
  'timeline.daysLeft': '{days} દિવસ બાકી',
  'timeline.overdue': '{days} દિવસ વીતી ગયા',
  'timeline.today': 'આજે જ',
  'timeline.basisRegistration':
    'નોંધણી અધિનિયમ, 1908 — કલમ 23: અમલના 4 મહિનામાં રજૂ કરવું.',
  'timeline.basisEnd': 'તમારી મુદત, કરારની તારીખથી ગણીને.',
  'timeline.basisNotice': 'અંતિમ તારીખમાંથી નોટિસ સમયગાળો બાદ.',
  'timeline.empty':
    'તારીખો જોવા માટે કરારની તારીખ અને મુદત ભરો.',
  'timeline.notRequired':
    'તમારી મુદત માટે જરૂરી નથી (12 મહિનાથી ઓછી) — નોંધણી વૈકલ્પિક છે.',
  'timeline.disclaimer':
    'તારીખો તમે ભરેલા આંકડા અને દર્શાવેલા કાનૂની નિયમ પરથી ગણવામાં આવે છે. આ યાદ અપાવવા માટે છે, કાનૂની નોટિસ નથી.',
};

const hi: Record<TranslationKey, string> = {
  'tab.home': 'होम',
  'tab.history': 'इतिहास',
  'tab.settings': 'सेटिंग्स',

  'common.back': 'पीछे',
  'common.optional': 'वैकल्पिक',

  'journey.title': 'आपकी साइन-सेफ यात्रा',
  'journey.label': 'साइन-सेफ यात्रा',
  'journey.allDone': 'सभी चरण पूरे — आप रहने के लिए तैयार हैं।',
  'journey.startPrompt': 'अपना किराया अनुबंध स्कैन करके शुरू करें।',
  'journey.stepsDone': '{total} में से {done} चरण पूरे',
  'journey.next': 'आगे: {title}',

  'level.teen.label': 'सरल',
  'level.teen.desc': 'सरल शब्द और छोटे वाक्य',
  'level.adult.label': 'मानक',
  'level.adult.desc': 'सरल भाषा, कानूनी जानकारी की जरूरत नहीं',
  'level.senior.label': 'अतिरिक्त स्पष्ट',
  'level.senior.desc': 'अतिरिक्त स्पष्ट शब्द, जटिल संख्याओं से बचता है',

  'settings.readingLevel': 'पठन स्तर',
  'settings.readingLevelSub': 'ऐप में व्याख्या कितनी सरल हो, यह चुनें',
  'settings.language': 'भाषा',
  'settings.languageSub': 'ऐप के लिए भाषा चुनें',
  'settings.languageNote':
    'अनुबंध का पाठ उसी भाषा में दिखेगा जिस भाषा में वह लिखा गया है।',
  'settings.about': 'NyayaSimplify के बारे में',
  'settings.aboutBody':
    'NyayaSimplify किरायेदारों को किराया अनुबंध समझने में मदद करता है — कानूनी भाषा सरल करके, जोखिम भरी धाराएँ दिखाकर और आपके दस्तावेज़ से जुड़े सवालों के जवाब देकर।',
  'settings.disclaimer': 'अस्वीकरण',
  'settings.disclaimerBody':
    'यह ऐप्लिकेशन MSc IT के शैक्षणिक प्रोजेक्ट के हिस्से के रूप में बनाया गया है। दिया गया विश्लेषण AI-सहायित है और इसे पेशेवर कानूनी सलाह नहीं माना जाना चाहिए। महत्वपूर्ण निर्णयों के लिए हमेशा योग्य कानूनी विशेषज्ञ से सलाह लें।',
  'settings.feedback': 'प्रतिक्रिया भेजें',
  'settings.version': 'संस्करण 1.0.0',

  'home.tagline': 'साइन करने से पहले अपना किराया अनुबंध समझें',
  'home.disclaimerBanner':
    'यह ऐप आपको किराया अनुबंध समझने में मदद करता है। यह कानूनी सलाह नहीं देता।',
  'home.getStarted': 'शुरू करें',
  'home.scanTitle': 'अनुबंध स्कैन करें',
  'home.scanDesc':
    'किराया अनुबंध पढ़ने और सरल बनाने के लिए कैमरा उस पर रखें',
  'home.uploadTitle': 'PDF अपलोड करें',
  'home.uploadDesc': 'अपने डिवाइस से किराया अनुबंध की PDF फ़ाइल चुनें',
  'home.historyTitle': 'इतिहास देखें',
  'home.historyDesc': 'पहले स्कैन किए गए अनुबंध देखें',
  'home.datesTitle': 'मुख्य तारीखें',
  'home.datesDesc': 'आपके अनुबंध से निकाली गई समय-सीमाएँ',
  'home.bottomDisclaimer':
    'NyayaSimplify किरायेदारों को किराया अनुबंध समझने में मदद के लिए बनाया गया एक शैक्षणिक प्रोजेक्ट है। सारा विश्लेषण AI-सहायित है और पेशेवर कानूनी सलाह का विकल्प नहीं है।',

  'timeline.title': 'मुख्य तारीखें',
  'timeline.subtitle': 'आपके अनुबंध से निकाली गई, हाथ से लिखी नहीं',
  'timeline.agreementDate': 'अनुबंध की तारीख',
  'timeline.agreementDateHint':
    'जिस तारीख को अनुबंध साइन हुआ (YYYY-MM-DD)। हम स्कैन की तारीख इस्तेमाल करते हैं।',
  'timeline.term': 'अवधि',
  'timeline.notice': 'नोटिस अवधि',
  'timeline.noticeHint': 'आपके अनुबंध की नोटिस धारा से',
  'timeline.monthsUnit': 'महीने',
  'timeline.registrationDeadline': 'पंजीकरण की अंतिम तारीख',
  'timeline.graceDeadline': 'देर से पंजीकरण की सीमा (जुर्माने सहित)',
  'timeline.noticeDeadline': 'नोटिस देने की अंतिम तारीख',
  'timeline.endDate': 'अनुबंध समाप्त होता है',
  'timeline.daysLeft': '{days} दिन शेष',
  'timeline.overdue': '{days} दिन बीत गए',
  'timeline.today': 'आज ही',
  'timeline.basisRegistration':
    'पंजीकरण अधिनियम, 1908 — धारा 23: निष्पादन के 4 महीने के भीतर प्रस्तुत करें।',
  'timeline.basisEnd': 'आपकी अवधि, अनुबंध की तारीख से गिनकर।',
  'timeline.basisNotice': 'अंतिम तारीख में से नोटिस अवधि घटाकर।',
  'timeline.empty': 'तारीखें देखने के लिए अनुबंध की तारीख और अवधि भरें।',
  'timeline.notRequired':
    'आपकी अवधि के लिए ज़रूरी नहीं (12 महीने से कम) — पंजीकरण वैकल्पिक है।',
  'timeline.disclaimer':
    'तारीखें आपके भरे आँकड़ों और दिखाए गए कानूनी नियम से निकाली जाती हैं। ये याद दिलाने के लिए हैं, कानूनी नोटिस नहीं।',
};

export const TRANSLATIONS: Record<LocaleCode, Record<TranslationKey, string>> = {
  en,
  gu,
  hi,
};
