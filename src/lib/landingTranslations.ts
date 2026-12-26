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
      'Rent Dharti Agri Rentals’ own modern tractors, harvesters, seed drills, and straw reapers across 40 villages near Indore. Transparent hourly and per-acre rates with fair queue booking and simple billing.',
    'home.browseEquipment': 'Browse Equipment',
    'home.login': 'Login',
    'home.adminLogin': 'Admin Login',
    'home.signUpFarmer': 'Sign Up as Farmer',
    'home.featureModernTitle': 'Modern Equipment',
    'home.featureModernDesc':
      'Rent our own fleet of tractors, combine harvesters, seed drills, and straw reapers — operated and maintained by Dharti Agri Rentals',
    'home.featureLocationTitle': 'Search by Location',
    'home.featureLocationDesc':
      'Find farm machinery close to your village. Filter by district, tehsil, or village to see what is available nearby',
    'home.featurePayTitle': 'Pay on Arrival',
    'home.featurePayDesc':
      'Simple, transparent hourly and per-acre rates in rupees with no GST. Pay after work by Cash, UPI, or after crop sale',
    'home.howItWorksTitle': 'How It Works',
    'home.step1Title': 'Browse Equipment',
    'home.step1Desc': 'Find the right tractor or implement near your village by category or location',
    'home.step2Title': 'Select Dates',
    'home.step2Desc': 'Choose your Kharif or Rabi slot and review clear hourly or per-acre rates',
    'home.step3Title': 'Confirm Booking',
    'home.step3Desc': 'Get a free machine and trained operator assigned automatically in a fair queue',
    'home.step4Title': 'Confirm & Pay',
    'home.step4Desc': 'Verify hours, acres, and field photo, then pay by Cash, UPI, or after crop sale',
    'home.ctaTitle': 'Ready to Get Started?',
    'home.ctaDesc':
      'Trusted agricultural machinery rental with trained operators, fair queue scheduling, and clear billing every season.',
    'home.footerTagline': 'Dharti Agri Rentals — Smart Agricultural Equipment Rental Management',
    'home.footerSub': 'Serving farmers across 40 villages near Indore.',
    'home.previewNotice':
      'You are viewing the Dharti Agri Rentals landing page. Additional modules will be added next.',
  },
  hi: {
    'home.title1': 'स्मार्ट कृषि उपकरण',
    'home.title2': 'किराया प्रबंधन मंच',
    'home.subtitle':
      'इंदौर के पास 40 गाँवों में धरती एग्री रेंटल्स के अपने आधुनिक ट्रैक्टर, हार्वेस्टर, सीड ड्रिल और स्ट्रॉ रीपर किराए पर लें। स्पष्ट घंटे/एकड़ दरें, निष्पक्ष कतार बुकिंग और सीधा बिल।',
    'home.browseEquipment': 'उपकरण देखें',
    'home.login': 'लॉगिन',
    'home.adminLogin': 'एडमिन लॉगिन',
    'home.signUpFarmer': 'किसान के रूप में जुड़ें',
    'home.featureModernTitle': 'आधुनिक कृषि उपकरण',
    'home.featureModernDesc':
      'धरती एग्री रेंटल्स के अपने ट्रैक्टर, कंबाइन हार्वेस्टर, सीड ड्रिल और स्ट्रॉ रीपर — प्रशिक्षित ऑपरेटर सहित',
    'home.featureLocationTitle': 'स्थान के अनुसार खोजें',
    'home.featureLocationDesc':
      'अपने खेत और गाँव के पास उपलब्ध मशीनें खोजें। जिला, तहसील या गाँव के अनुसार तुरंत फ़िल्टर करें',
    'home.featurePayTitle': 'काम के बाद भुगतान',
    'home.featurePayDesc':
      'रुपये में स्पष्ट घंटे व एकड़ दरें, कोई GST नहीं। काम की पुष्टि के बाद नकद, UPI या फसल बिक्री के बाद भुगतान करें',
    'home.howItWorksTitle': 'यह कैसे काम करता है',
    'home.step1Title': 'उपकरण चुनें',
    'home.step1Desc': 'अपने गाँव के पास नाम, प्रकार या स्थान से सही कृषि मशीन खोजें',
    'home.step2Title': 'तारीख तय करें',
    'home.step2Desc': 'खरीफ या रबी बुवाई-कटाई की तारीख चुनें और स्पष्ट किराया देखें',
    'home.step3Title': 'बुकिंग पक्की करें',
    'home.step3Desc': 'मशीन मालिक से सीधे जुड़ें और एक क्लिक में अपना स्लॉट बुक करें',
    'home.step4Title': 'पुष्टि और भुगतान',
    'home.step4Desc': 'घंटे, एकड़ और खेत की फोटो देखकर नकद, UPI या फसल बिक्री के बाद भुगतान करें',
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
      'इंदूरजवळील 40 गावांमध्ये धरती अ‍ॅग्री रेंटल्सचे स्वतःचे आधुनिक ट्रॅक्टर, हार्वेस्टर, सीड ड्रिल आणि स्ट्रॉ रीपर भाड्याने घ्या. स्पष्ट तास/एकर दर आणि रास्त रांग बुकिंग.',
    'home.browseEquipment': 'उपकरणे पहा',
    'home.login': 'लॉगिन',
    'home.adminLogin': 'एडमिन लॉगिन',
    'home.signUpFarmer': 'शेतकरी म्हणून नोंदणी करा',
    'home.featureModernTitle': 'आधुनिक उपकरणे',
    'home.featureModernDesc':
      'धरती अ‍ॅग्री रेंटल्सचे स्वतःचे ट्रॅक्टर, हार्वेस्टर, सीड ड्रिल आणि स्ट्रॉ रीपर — प्रशिक्षित ऑपरेटरसह',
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
    'home.step4Title': 'खात्री आणि पेमेंट',
    'home.step4Desc': 'काम पूर्ण झाल्यावर तास/एकर पाहून रोख, UPI किंवा पीक विक्रीनंतर पैसे द्या',
    'home.ctaTitle': 'सुरुवात करण्यासाठी तयार आहात?',
    'home.ctaDesc':
      'भारतीय शेतकरी आणि यंत्र मालकांना जोडून शेती भाडे व्यवस्थापन सोपे करणारे व्यासपीठ.',
    'home.footerTagline': 'Dharti Agri Rentals — स्मार्ट शेती उपकरण भाडे व्यवस्थापन',
    'home.footerSub': 'भारतीय शेतकरी आणि कृषी यंत्र मालकांसाठी निर्मित.',
    'home.previewNotice':
      'तुम्ही सध्या Dharti Agri Rentals लँडिंग पेज पाहत आहात. पुढील मॉड्यूल्स नंतर जोडले जातील.',
  },
}
