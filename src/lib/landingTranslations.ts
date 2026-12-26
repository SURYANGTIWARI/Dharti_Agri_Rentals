export type Lang = 'en' | 'hi' | 'mr'

export type LandingTranslationKey =
  | 'home.title1'
  | 'home.title2'
  | 'home.subtitle'
  | 'home.browseEquipment'
  | 'home.login'
  | 'home.adminLogin'
  | 'home.signUpFarmer'
  | 'home.featureModernTitle'
  | 'home.featureModernDesc'
  | 'home.featureLocationTitle'
  | 'home.featureLocationDesc'
  | 'home.featurePayTitle'
  | 'home.featurePayDesc'
  | 'home.howItWorksTitle'
  | 'home.step1Title'
  | 'home.step1Desc'
  | 'home.step2Title'
  | 'home.step2Desc'
  | 'home.step3Title'
  | 'home.step3Desc'
  | 'home.step4Title'
  | 'home.step4Desc'
  | 'home.ctaTitle'
  | 'home.ctaDesc'
  | 'home.footerTagline'
  | 'home.footerSub'
  | 'home.previewNotice'

type Translations = Record<LandingTranslationKey, string>

export const landingTranslations: Record<Lang, Translations> = {
  en: {
    'home.title1': 'Smart Agricultural',
    'home.title2': 'Equipment Rental Management',
    'home.subtitle':
      'Access modern tractors, harvesters, seed drills, and implements across Indian villages without the burden of ownership. Book by the day, coordinate rentals smoothly, and pay on delivery.',
    'home.browseEquipment': 'Browse Equipment',
    'home.login': 'Login',
    'home.adminLogin': 'Admin Login',
    'home.signUpFarmer': 'Sign Up as Farmer',
    'home.featureModernTitle': 'Modern Equipment',
    'home.featureModernDesc':
      'Access a wide range of tractors, combine harvesters, seed drills, and straw reapers from verified machinery owners near you',
    'home.featureLocationTitle': 'Search by Location',
    'home.featureLocationDesc':
      'Find farm machinery close to your village. Filter by district, tehsil, or village to see what is available nearby',
    'home.featurePayTitle': 'Pay on Arrival',
    'home.featurePayDesc':
      'Simple and transparent pricing in rupees. No mandatory advance online payment—pay the owner when equipment reaches your farm',
    'home.howItWorksTitle': 'How It Works',
    'home.step1Title': 'Browse Equipment',
    'home.step1Desc': 'Find the right tractor or implement near your village by category or location',
    'home.step2Title': 'Select Dates',
    'home.step2Desc': 'Choose your Kharif or Rabi rental dates and review clear daily charges',
    'home.step3Title': 'Confirm Booking',
    'home.step3Desc': 'Connect directly with the machinery owner and lock your slot in one click',
    'home.step4Title': 'Pay on Delivery',
    'home.step4Desc': 'Pay comfortably in cash or on arrival once the equipment reaches your field',
    'home.ctaTitle': 'Ready to Get Started?',
    'home.ctaDesc':
      'Connecting Indian farmers with trusted machinery owners to simplify agricultural rental operations every season.',
    'home.footerTagline': 'Dharti Agri Rentals — Smart Agricultural Equipment Rental Management',
    'home.footerSub': 'Built for Indian farmers and agricultural machinery owners.',
    'home.previewNotice':
      'You are viewing the Dharti Agri Rentals landing page. Additional modules will be added next.',
  },
  hi: {
    'home.title1': 'स्मार्ट कृषि उपकरण',
    'home.title2': 'किराया प्रबंधन मंच',
    'home.subtitle':
      'मालिकाना खर्च के बिना अपने गाँव में आधुनिक ट्रैक्टर, हार्वेस्टर, सीड ड्रिल और कृषि यंत्र किराए पर लें। दिन के हिसाब से बुक करें, किराया संचालन सरल बनाएं और डिलीवरी पर भुगतान करें।',
    'home.browseEquipment': 'उपकरण देखें',
    'home.login': 'लॉगिन',
    'home.adminLogin': 'एडमिन लॉगिन',
    'home.signUpFarmer': 'किसान के रूप में जुड़ें',
    'home.featureModernTitle': 'आधुनिक कृषि उपकरण',
    'home.featureModernDesc':
      'सत्यापित मालिकों से ट्रैक्टर, कंबाइन हार्वेस्टर, सीड ड्रिल और स्ट्रॉ रीपर जैसे आधुनिक कृषि यंत्र आसानी से उपलब्ध',
    'home.featureLocationTitle': 'स्थान के अनुसार खोजें',
    'home.featureLocationDesc':
      'अपने खेत और गाँव के पास उपलब्ध मशीनें खोजें। जिला, तहसील या गाँव के अनुसार तुरंत फ़िल्टर करें',
    'home.featurePayTitle': 'डिलीवरी पर भुगतान',
    'home.featurePayDesc':
      'रुपये में स्पष्ट और पारदर्शी किराया। ऑनलाइन अग्रिम भुगतान जरूरी नहीं—मशीन खेत पर पहुँचने पर भुगतान करें',
    'home.howItWorksTitle': 'यह कैसे काम करता है',
    'home.step1Title': 'उपकरण चुनें',
    'home.step1Desc': 'अपने गाँव के पास नाम, प्रकार या स्थान से सही कृषि मशीन खोजें',
    'home.step2Title': 'तारीख तय करें',
    'home.step2Desc': 'खरीफ या रबी बुवाई-कटाई की तारीख चुनें और स्पष्ट किराया देखें',
    'home.step3Title': 'बुकिंग पक्की करें',
    'home.step3Desc': 'मशीन मालिक से सीधे जुड़ें और एक क्लिक में अपना स्लॉट बुक करें',
    'home.step4Title': 'पहुँचने पर भुगतान',
    'home.step4Desc': 'उपकरण खेत पर पहुँचने के बाद नकद या सुविधाजनक तरीके से भुगतान करें',
    'home.ctaTitle': 'शुरुआत करने के लिए तैयार हैं?',
    'home.ctaDesc':
      'हर फसल सीजन में किसानों को भरोसेमंद मशीन मालिकों से जोड़कर कृषि किराया प्रबंधन को सरल बनाने वाला मंच।',
    'home.footerTagline': 'Dharti Agri Rentals — स्मार्ट कृषि उपकरण किराया प्रबंधन',
    'home.footerSub': 'भारतीय किसानों और कृषि मशीन मालिकों के लिए निर्मित।',
    'home.previewNotice':
      'आप अभी Dharti Agri Rentals लैंडिंग पेज देख रहे हैं। आगे के मॉड्यूल अगले चरण में जोड़े जाएंगे।',
  },
  mr: {
    'home.title1': 'स्मार्ट शेती उपकरण',
    'home.title2': 'भाडे व्यवस्थापन मंच',
    'home.subtitle':
      'मालकीच्या खर्चाशिवाय आपल्या गावात आधुनिक ट्रॅक्टर, हार्वेस्टर, पेरणी यंत्रे आणि शेती अवजारे भाड्याने मिळवा. दिवसानुसार बुक करा आणि वितरणावर पैसे द्या.',
    'home.browseEquipment': 'उपकरणे पहा',
    'home.login': 'लॉगिन',
    'home.adminLogin': 'एडमिन लॉगिन',
    'home.signUpFarmer': 'शेतकरी म्हणून नोंदणी करा',
    'home.featureModernTitle': 'आधुनिक उपकरणे',
    'home.featureModernDesc':
      'सत्यापित मालकांकडून ट्रॅक्टर, हार्वेस्टर, सीड ड्रिल आणि विशेष शेती उपकरणांची विस्तृत श्रेणी मिळवा',
    'home.featureLocationTitle': 'स्थानानुसार शोधा',
    'home.featureLocationDesc':
      'आपल्या शेताजवळ आणि गावाजवळ उपकरणे शोधा. जिल्हा किंवा गावानुसार फिल्टर करा',
    'home.featurePayTitle': 'आगमनावर पैसे द्या',
    'home.featurePayDesc':
      'डिजिटल पेमेंट आवश्यक नाही. उपकरण शेतावर पोहोचल्यावर मालकाला रोख पैसे द्या',
    'home.howItWorksTitle': 'हे कसे कार्य करते',
    'home.step1Title': 'उपकरणे पहा',
    'home.step1Desc': 'नाव किंवा स्थानानुसार आपल्या गावाजवळचे योग्य उपकरण शोधा',
    'home.step2Title': 'तारखा निवडा',
    'home.step2Desc': 'भाडे कालावधी निवडा आणि पारदर्शक दर तपासा',
    'home.step3Title': 'बुकिंग निश्चित करा',
    'home.step3Desc': 'एका क्लिकने आपली बुकिंग पूर्ण करा',
    'home.step4Title': 'वितरणावर पैसे द्या',
    'home.step4Desc': 'उपकरण शेतावर आल्यावर मालकाला रोख पैसे द्या',
    'home.ctaTitle': 'सुरुवात करण्यासाठी तयार आहात?',
    'home.ctaDesc':
      'भारतीय शेतकरी आणि यंत्र मालकांना जोडून शेती भाडे व्यवस्थापन सोपे करणारे व्यासपीठ.',
    'home.footerTagline': 'Dharti Agri Rentals — स्मार्ट शेती उपकरण भाडे व्यवस्थापन',
    'home.footerSub': 'भारतीय शेतकरी आणि कृषी यंत्र मालकांसाठी निर्मित.',
    'home.previewNotice':
      'तुम्ही सध्या Dharti Agri Rentals लँडिंग पेज पाहत आहात. पुढील मॉड्यूल्स नंतर जोडले जातील.',
  },
}
