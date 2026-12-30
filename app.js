// Jabali Towers: page logic. Scroll position drives the film: the photoreal one in photo.js, or the 3D model in scene.js.
import { createScene, TOWERS } from "./scene.js?v=2";
import { createPhoto } from "./photo.js?v=2";
import { createSection } from "./section.js?v=121";
import { LANGS, FONTS, MORE } from "./lang.js?v=22";
import { REAL } from "./real360.js?v=40";
import { PLAN_INDEX } from "./plan-index.js?v=2";
import { sound } from "./sound.js?v=3";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (v, a, b) => clamp((v - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);

// ---------------------------------------------------------------------------
// Content. Edit text here. Every fact comes from the brochure, the investor
// presentation or jabalitowers.com.
// ---------------------------------------------------------------------------
const HOMES = [
  { id: "studio", total: 49.25, apt: 39.25, bal: 10, plan: "media/plan-studio.png", range: "41 to 74" },
  { id: "1br", total: 83.7, apt: 64.7, bal: 19, plan: "media/plan-1br.png", range: "66 to 84" },
  { id: "2br", total: 126.5, apt: 104.5, bal: 22, plan: "media/plan-2br.png", range: "107 to 147" },
  { id: "3br", total: 168.3, apt: 132.3, bal: 36, plan: "media/plan-3br.png", range: "163 to 207", parking: true },
  // on the top levels only. Their figures and drawings are the home's own, off the architect's floor sheet (plan-index.js)
  { id: "duplex", sheet: true }, { id: "penthouse", sheet: true },
];
// bearing: rough compass direction from Tatu City; dist: length of the arc on screen, not kilometres.
const PLACES = [
  { id: "kasarani", min: 10, bearing: 188, dist: 95 },
  { id: "un", min: 30, bearing: 246, dist: 165 },
  { id: "westlands", min: 30, bearing: 224, dist: 215 },
  { id: "cbd", min: 35, bearing: 203, dist: 245 },
  { id: "jkia", min: 40, bearing: 160, dist: 255 },
];
const RAIL = ["rPlot", "rBlue", "rStruct", "rFacade", "rHome", "rInside", "rWhere"];

const T = {
  en: {
    rLiving: "Living room", rBedroom: "Bedroom", rBed2: "Bedroom 2", rBed3: "Bedroom 3", rBath: "Bathroom", rKitchen: "Kitchen", rBalcony: "Balcony", rPool: "Pool", rBar: "Bar terrace", rGarden: "Garden", rWest: "West corner", rSE: "South-east corner", rNW: "North-west corner", rSW: "South-west corner", rLounge: "Lounge terrace", rLoungers: "Pool loungers", rPergola: "Pergola", rCourt: "Basketball court", rPlay: "Playground", rSwing: "Swings", rBench: "Garden benches", rGym: "Gym", rCowork: "Co-working", rMeeting: "Meeting area", rSauna: "Sauna", rGames: "Games room", rKids: "Children's playroom", rLobby: "Lobby", rCafe: "Lobby café", rLift: "Lifts", spotsL: "Go to",
    podium: "Podium", ground: "Ground floor", mWalkGf: "Walk the ground floor", gfStep: "Walk the plaza and the court, or open a home:", mWalkPod: "Walk the podium", podStep: "Walk the podium, or open a home:", sound: "Sound", dayTime: "Time of day", dusk: "Dusk", hintPod: "Arrow keys or the pad to walk · drag to look · press the ground to go there · press a sign to go straight there · layout from the project's drawings · planting and furniture indicative",
    loading: "Raising floor", navHomes: "Homes", navInside: "Step inside", navAmen: "Amenities", navTatu: "Tatu City", navInvest: "Ownership",
    book: "Book a call", choose: "Choose your home", hint: "Scroll to build", madeBy: "Made by", floorLbl: "Floor", of: "of",
    h0eyebrow: "Tatu City · Kenya", h0: "Live above <em>the ordinary.</em>",
    h0p: "Two towers of 31 and 20 storeys in the heart of Tatu City. Scroll, and watch this plot become your home.",
    h1eyebrow: "02 · Blueprint", h1: "Drawn for light, views and air.",
    h1p: "Designed by Spectrum, with expansive balconies, panoramic views and light-filled interiors on every floor.",
    h2eyebrow: "03 · Structure", h2: "Rising, floor by floor.",
    h2p: "Work is under way on site in Tatu Central. Estimated completion: December 2028.",
    h3eyebrow: "04 · Facade", h3: "Warm terracotta, lit at dusk.",
    h3p: "A lattice crown marks both towers on the Tatu City skyline, above shops, restaurants and gardens at street level.",
    liftPick: "Choose a level", fTitle: "Choose your home", fHow: "Scroll to move up and down · double-press a level to step inside", fOpen: "Open a home on floor {n}:", fLook: "Look out from here", fLookBack: "Back to the plan", fBack: "Back to the tower", hintTower: "Drag to rotate · towers placed on a real drone photo of the site", hintView: "Drag to look around · real 360° drone photo from the plot at 81 m, adjusted to this floor", fSub: "Six home types, from studios to duplexes and penthouses.",
    fTotalL: "Total area, m²", fAptL: "Apartment, m²", fBalL: "Balcony, m²", enlarge: "Tap to enlarge",
    premium: "Higher floors are priced at a premium.", price: "Ask for today's price",
    studio: "Studio", "1br": "One bedroom", "2br": "Two bedrooms", "3br": "Three bedrooms", duplex: "Duplex", penthouse: "Penthouse", rOffice: "Office", rStudio: "Studio", rLiving2: "Living room 2", rBilliard: "Billiard room", rSpa: "Spa pool", rUp: "Upstairs", rDown: "Downstairs", noteSheet: "Areas from the architect's floor plan of this level.",
    noteRange: "This type ranges from {r} m².", notePark: " One parking space included.", notePark0: " Parking can be bought separately.",
    amenities: "Amenities", wCalm: "Calm", wBreeze: "Breeze", wStrong: "Strong wind", wLight: "Light load", wHeavy: "Heavy load", wNote2: "The columns and core from the engineer's drawing · movement drawn many times larger, colours indicative", tower31: "31-storey tower", tower20: "20-storey tower",
    h5eyebrow: "06 · Step inside", h5: "Through the window.", h5p: "Keep scrolling to fly into a lit home on the 18th floor.",
    inEyebrow: "Filmed in the show apartments", inTitle: "Walk the real thing.",
    inP: "These are the finished show apartments in Tatu City, filmed room by room. Four interior finishing styles are available.",
    t1: "One-bedroom apartment", t1s: "84 m² in total · 19 m² balcony", t2: "Two-bedroom apartment", t2s: "127 m² in total · 22 m² balcony",
    wTitle: "On Nairobi's doorstep.", wSub: "Reached by Thika Road, the Eastern and Northern Bypasses and Kamiti Road.",
    wNote: "Within Tatu City: international schools, the Tatu Wildlife Sanctuary, offices, shops and restaurants.",
    min: "MIN", kasarani: "Kasarani Stadium", kasaraniS: "Sport", un: "United Nations", unS: "Gigiri", westlands: "Westlands", westlandsS: "Business district",
    cbd: "Nairobi CBD", cbdS: "City centre", jkia: "Jomo Kenyatta Airport", jkiaS: "International flights",
    rPlot: "Plot", rBlue: "Blueprint", rStruct: "Structure", rFacade: "Facade", rHome: "Your home", rInside: "Inside", rWhere: "Location",
    dEyebrow: "The architecture", dTitle: "Two towers, <em>every side.</em>", dP: "Scroll to turn the model. This is the architect's own render of Jabali Towers.",
    aEyebrow: "Lifestyle and amenities", aTitle: "Live, work and unwind <em>without leaving home.</em>", aP: "Every amenity is reserved for residents and their guests.",
    a1: "Infinity pool and sun deck", a2: "Fully equipped gym", a3: "Business lounge and co-working", a4: "Lobby and concierge", a5: "Shops and restaurants below",
    amen: ["Infinity pool with a sun deck", "Fully equipped gym", "Steam rooms, sauna and wellness rooms", "Gardens and outdoor space for residents", "Children's play area and indoor games room", "Multi-purpose hall, barbecue and gathering areas", "Concierge for home, travel and leisure", "Valet parking", "Business lounge and co-working space", "24/7 security patrols and CCTV across Tatu City"],
    n1: "retail shops and restaurants", n2: "of office space", n3: "hotel in the same development", n4: "parking bays for residents and guests",
    cEyebrow: "Tatu City", cTitle: "A new city, grown on <em>coffee land.</em>",
    cP: "Tatu City is a 5,000-acre city and Kenya's first operational Special Economic Zone: homes, schools, offices and nature in one place, with coffee estates still growing around it.",
    c1: "acres, master-planned", c2: "businesses based here", c3: "students in school every day", c4: "acre wildlife sanctuary", c5: "renewable energy",
    cFine: "Footage: coffee fields at Tatu City, filmed by our team.",
    pTag: "Real drone footage of the Jabali Towers site.", pEyebrow: "On site today", pTitle: "The plot is real. <em>So is the progress.</em>",
    pP: "This is the actual site in Tatu Central, with piling under way. Mabani is the main contractor.", pDateL: "Estimated completion", pDate: "December 2028",
    iEyebrow: "Ownership", iTitle: "Yours to own, <em>from anywhere.</em>", iP: "Buyers from around the world can own a home at Jabali Towers in their own name.",
    i1s: "Title", i1: "99-year leasehold", i1p: "Foreigners can own property in Kenya under leasehold tenure of up to 99 years, with no local shareholder.",
    i2s: "Paperwork", i2: "A passport and a KRA PIN", i2p: "The Kenya Revenue Authority PIN certificate is obtained for you within three days.",
    i3s: "After handover", i3: "Managed for you", i3p: "Rental and maintenance management: marketing, tenant screening, rent collection and repairs.",
    i4s: "Developer's projection", i4: "5–15% rental return", i4p: "Expected rental return, with 15–25% projected annual price appreciation, from the Jabali Towers investor presentation.",
    iFine: "Projections are not guarantees. Property values and rental income can fall as well as rise, and buying property abroad carries currency, legal and market risks. Take independent advice before you buy.",
    tEyebrow: "Who is behind it", tTitle: "Built by people who <em>build cities.</em>",
    r1s: "Developer", r1p: "Africa's new city builder, and the owner and developer of Tatu City.",
    r2s: "Design", r2p: "Architecture, interior design and master planning.",
    r3s: "Main contractor", r3p: "Design-build contractor, from engineering to construction and fit-out.",
    r4s: "Export and logistics", r4p: "Saudi export platform supplying construction materials to the project.",
    r5s: "Investment partner", r5p: "Part of Mabani Aljazeera Group, which has taken an equity stake in Jabali Towers.",
    kEyebrow: "Talk to us", kTitle: "Find the floor that is <em>yours.</em>", kP: "Swan Properties will walk you through availability, prices and payment plans.",
    footMap: "The neighbourhood in the model shows the area as it was photographed; heights, trees and part of the township are indicative. Map data",
    foot1: "Pictures of the finished towers are artist's impressions placed on real drone photographs of the site. Areas shown are for the plan types pictured. The floor layouts in the section model follow the architect's detail design plan of each level. The view from each floor is built from a real 360° drone photograph taken at the plot, 81 m above the ground, and is indicative. Interior finishes in the homes follow the interior designer's detailed design schedule and are subject to sample approval and approved equivalents. The shape and styling of furniture, decor, the lobbies, the outside of the towers and night lighting in the walk-through are indicative.", cutHint: "Drag to rotate · architect's floor plan", cutHintP: "Drag to rotate · ground floor and podium from the architect's plans", to3d: "Show the 3D model", toPhoto: "Show the photoreal film", rangeJoin: " to ", m3d: "3D", mTop: "From above", mWalk: "Walk inside", mView: "View out", day: "Day", night: "Night", nightNote: "night lighting is an imitation", zoomIn: "Zoom in", zoomOut: "Zoom out", sides: "Other sides", sidePrev: "Previous side", sideNext: "Next side", flUp: "Up one floor", flDown: "Down one floor", hintWalk: "Arrow keys or the pad to walk · drag to look · ▼ ▲ to change floor · finishes per the interior design · furniture and decor indicative",
    hintReal: "press a room's sign to go straight there",
  },
  ar: {
    rLiving: "غرفة المعيشة", rBedroom: "غرفة النوم", rBed2: "غرفة النوم 2", rBed3: "غرفة النوم 3", rBath: "الحمّام", rKitchen: "المطبخ", rBalcony: "الشرفة", rPool: "المسبح", rBar: "تراس البار", rGarden: "الحديقة", rWest: "الركن الغربي", rSE: "الركن الجنوبي الشرقي", rNW: "الركن الشمالي الغربي", rSW: "الركن الجنوبي الغربي", rLounge: "تراس الجلوس", rLoungers: "كراسي المسبح", rPergola: "البرجولا", rCourt: "ملعب السلة", rPlay: "ملعب الأطفال", rSwing: "الأراجيح", rBench: "مقاعد الحديقة", rGym: "النادي الرياضي", rCowork: "مساحة العمل المشتركة", rMeeting: "منطقة الاجتماعات", rSauna: "الساونا", rGames: "غرفة الألعاب", rKids: "غرفة لعب الأطفال", rLobby: "الردهة", rCafe: "مقهى الردهة", rLift: "المصاعد", spotsL: "انتقل إلى",
    zoomIn: "تكبير", zoomOut: "تصغير",
    podium: "البوديوم", ground: "الطابق الأرضي", mWalkGf: "تجوّل في الطابق الأرضي", gfStep: "تجوّل في الساحة والملعب، أو افتح وحدة:", mWalkPod: "تجوّل في البوديوم", podStep: "تجوّل في البوديوم، أو افتح وحدة:", sound: "الصوت", dayTime: "وقت اليوم", dusk: "الغروب", hintPod: "الأسهم أو القرص للمشي · اسحب للنظر · اضغط على الأرض للذهاب إليها · اضغط على الرمز للانتقال مباشرة · التوزيع من مخططات المشروع · الزراعة والأثاث استرشاديان",
    loading: "نرفع الطابق", navHomes: "الوحدات", navInside: "من الداخل", navAmen: "المرافق", navTatu: "تاتو سيتي", navInvest: "التملّك",
    book: "احجز مكالمة", choose: "اختر وحدتك", hint: "مرّر للأسفل لتبني البرج", madeBy: "من إعداد", floorLbl: "الطابق", of: "من",
    h0eyebrow: "تاتو سيتي · كينيا", h0: "سكنٌ راقٍ <em>في أحضان الطبيعة.</em>",
    h0p: "برجان من 31 و20 طابقًا في قلب تاتو سيتي. مرّر للأسفل وشاهد هذه الأرض تتحوّل إلى بيتك.",
    h1eyebrow: "02 · المخطط", h1: "تصميمٌ للضوء والإطلالة والهواء.",
    h1p: "من تصميم «سبكتروم»: شرفات واسعة وإطلالات مفتوحة ومساحات يغمرها الضوء في كل طابق.",
    h2eyebrow: "03 · الهيكل", h2: "يرتفع طابقًا بعد طابق.",
    h2p: "العمل جارٍ في الموقع في تاتو سنترال. الإنجاز المتوقع: ديسمبر 2028.",
    h3eyebrow: "04 · الواجهة", h3: "دفء التيراكوتا في ضوء الغروب.",
    h3p: "تاجٌ معدني مشبّك يميّز البرجين في أفق تاتو سيتي، وتحتهما متاجر ومطاعم وحدائق على مستوى الشارع.",
    liftPick: "اختر الطابق", fTitle: "اختر وحدتك", fHow: "مرّر للصعود والنزول · اضغط مرتين على طابق للدخول إليه", fOpen: "افتح وحدة في الطابق {n}:", fLook: "شاهد الإطلالة من هنا", fLookBack: "العودة إلى المخطط", fBack: "العودة إلى البرج", hintTower: "اسحب للتدوير · الأبراج موضوعة على صورة جوية حقيقية للموقع", hintView: "اسحب لتنظر حولك · صورة جوية حقيقية 360° من الموقع على ارتفاع 81 م، معدّلة لهذا الطابق", fSub: "ستة أنواع من الوحدات، من الاستوديو إلى الدوبلكس والبنتهاوس.",
    fTotalL: "المساحة الإجمالية م²", fAptL: "مساحة الشقة م²", fBalL: "مساحة البلكونة م²", enlarge: "اضغط للتكبير",
    premium: "الطوابق العليا أعلى سعرًا.", price: "اسأل عن السعر اليوم",
    studio: "استوديو", "1br": "غرفة نوم واحدة", "2br": "غرفتا نوم", "3br": "ثلاث غرف نوم", duplex: "دوبلكس", penthouse: "بنتهاوس", rOffice: "مكتب", rStudio: "استوديو", rLiving2: "غرفة المعيشة 2", rBilliard: "غرفة البلياردو", rSpa: "حوض جاكوزي", rUp: "الطابق العلوي", rDown: "الطابق السفلي", noteSheet: "المساحات من مخطط المعماري لهذا الطابق.",
    noteRange: "تتراوح مساحة هذا النوع بين {r} م².", notePark: " يشمل موقف سيارة واحدًا.", notePark0: " يمكن شراء موقف السيارة بشكل مستقل.",
    amenities: "المرافق", wCalm: "هدوء", wBreeze: "نسيم", wStrong: "رياح قوية", wLight: "حمل خفيف", wHeavy: "حمل ثقيل", wNote2: "الأعمدة والنواة من مخطط المهندس الإنشائي · الحركة مكبّرة مرات كثيرة والألوان إرشادية", tower31: "برج الـ31 طابقًا", tower20: "برج الـ20 طابقًا",
    h5eyebrow: "06 · من الداخل", h5: "عبر النافذة.", h5p: "واصل التمرير لتدخل شقة مضاءة في الطابق الثامن عشر.",
    inEyebrow: "مصوَّر في الشقق النموذجية", inTitle: "تجوّل في الشقة الحقيقية.",
    inP: "هذه هي الشقق النموذجية الجاهزة في تاتو سيتي، مصوّرة غرفةً غرفة. تتوفر أربعة أنماط للتشطيب الداخلي.",
    t1: "شقة بغرفة نوم واحدة", t1s: "84 م² إجمالًا · بلكونة 19 م²", t2: "شقة بغرفتي نوم", t2s: "127 م² إجمالًا · بلكونة 22 م²",
    wTitle: "على أعتاب نيروبي.", wSub: "يصلها طريق ثيكا والطريقان الدائريان الشرقي والشمالي وطريق كاميتي.",
    wNote: "داخل تاتو سيتي: مدارس عالمية، ومحمية تاتو للحياة البرية، ومكاتب ومتاجر ومطاعم.",
    min: "دقيقة", kasarani: "استاد كاساراني", kasaraniS: "رياضة", un: "مقر الأمم المتحدة", unS: "غيغيري", westlands: "ويستلاندز", westlandsS: "حي الأعمال",
    cbd: "وسط نيروبي", cbdS: "مركز المدينة", jkia: "مطار جومو كينياتا", jkiaS: "رحلات دولية",
    rPlot: "الأرض", rBlue: "المخطط", rStruct: "الهيكل", rFacade: "الواجهة", rHome: "وحدتك", rInside: "الداخل", rWhere: "الموقع",
    dEyebrow: "العمارة", dTitle: "برجان، <em>من كل الجهات.</em>", dP: "مرّر للأسفل لتدوير المجسّم. هذا تصوّر المعماري لأبراج جبالي.",
    aEyebrow: "أسلوب الحياة والمرافق", aTitle: "عِش واعمل واسترخِ <em>دون أن تغادر بيتك.</em>", aP: "جميع المرافق خاصة بالسكان وضيوفهم.",
    a1: "مسبح إنفينيتي ومنطقة للتشمّس", a2: "نادٍ رياضي مجهّز بالكامل", a3: "صالة أعمال ومساحات عمل مشتركة", a4: "الردهة وخدمات الكونسيرج", a5: "متاجر ومطاعم في الأسفل",
    amen: ["مسبح إنفينيتي مع منطقة للتشمّس", "نادٍ رياضي متكامل ومجهّز بالكامل", "غرف بخار وساونا ومرافق للعافية", "حدائق ومساحات خارجية خاصة بالسكان", "منطقة ألعاب للأطفال وغرفة ألعاب داخلية", "صالة متعددة الاستخدامات ومناطق للشواء والتجمعات", "خدمات كونسيرج للسكن والسفر والترفيه", "خدمة صفّ السيارات", "صالة أعمال ومساحات عمل مشتركة", "دوريات أمنية وكاميرات مراقبة على مدار الساعة في تاتو سيتي"],
    n1: "متجرًا ومطعمًا", n2: "مساحات مكتبية", n3: "فندق ضمن المشروع نفسه", n4: "موقف سيارات للسكان والضيوف",
    cEyebrow: "تاتو سيتي", cTitle: "مدينة جديدة، نبتت على <em>أرض القهوة.</em>",
    cP: "تاتو سيتي مدينة متكاملة على مساحة 5,000 فدان، وأول منطقة اقتصادية خاصة عاملة في كينيا: سكن ومدارس وأعمال وطبيعة في مكان واحد، وما زالت مزارع القهوة تحيط بها.",
    c1: "فدان بتخطيط متكامل", c2: "شركة تعمل هنا", c3: "طالب في مدارسها كل يوم", c4: "فدانًا لمحمية الحياة البرية", c5: "طاقة متجددة",
    cFine: "اللقطات: حقول القهوة في تاتو سيتي، من تصوير فريقنا.",
    pTag: "تصوير جوي حقيقي لموقع أبراج جبالي.", pEyebrow: "الموقع اليوم", pTitle: "الأرض حقيقية. <em>والتقدّم كذلك.</em>",
    pP: "هذا هو الموقع الفعلي في تاتو سنترال، وأعمال الخوازيق جارية. «مباني» هي المقاول الرئيسي.", pDateL: "الإنجاز المتوقع", pDate: "ديسمبر 2028",
    iEyebrow: "التملّك", iTitle: "ملكٌ لك، <em>أينما كنت.</em>", iP: "يستطيع المشترون من أنحاء العالم تملّك وحدة في أبراج جبالي بأسمائهم.",
    i1s: "الملكية", i1: "حق انتفاع 99 عامًا", i1p: "يحق للأجانب تملّك العقار في كينيا بنظام حق الانتفاع لمدة تصل إلى 99 عامًا، دون شريك محلي.",
    i2s: "الأوراق", i2: "جواز سفر ورقم ضريبي كيني", i2p: "تُستخرج لك شهادة الرقم الضريبي من هيئة الإيرادات الكينية خلال ثلاثة أيام.",
    i3s: "بعد التسليم", i3: "نديرها عنك", i3p: "إدارة التأجير والصيانة: التسويق، اختيار المستأجرين، تحصيل الإيجار والإصلاحات.",
    i4s: "توقعات المطوّر", i4: "عائد إيجاري 5–15%", i4p: "العائد الإيجاري المتوقع، مع ارتفاع سنوي متوقع في الأسعار 15–25%، بحسب العرض الاستثماري لأبراج جبالي.",
    iFine: "التوقعات ليست ضمانًا. قد تنخفض قيمة العقار ودخل الإيجار كما قد ترتفع، وشراء عقار في الخارج ينطوي على مخاطر العملة والأنظمة والسوق. استشر جهة مستقلة قبل الشراء.",
    tEyebrow: "من يقف وراء المشروع", tTitle: "يبنيه من <em>يبنون المدن.</em>",
    r1s: "المطوّر", r1p: "باني المدن الجديدة في أفريقيا، ومالك ومطوّر تاتو سيتي.",
    r2s: "التصميم", r2p: "العمارة والتصميم الداخلي والتخطيط العام.",
    r3s: "المقاول الرئيسي", r3p: "مقاول تصميم وتنفيذ، من الهندسة إلى البناء والتجهيز.",
    r4s: "التصدير والخدمات اللوجستية", r4p: "منصة تصدير سعودية تورّد مواد البناء للمشروع.",
    r5s: "الشريك المستثمر", r5p: "إحدى شركات مجموعة مباني الجزيرة التي استثمرت في أبراج جبالي.",
    kEyebrow: "تواصل معنا", kTitle: "اختر الطابق الذي <em>يناسبك.</em>", kP: "فريق «سوان العقارية» يشرح لك المتاح والأسعار وخطط الدفع.",
    footMap: "الحي المحيط في المجسّم يعرض المنطقة كما صُوّرت؛ الارتفاعات والأشجار وجزء من البلدة المجاورة إرشادية. بيانات الخريطة",
    foot1: "صور الأبراج المكتملة تصوّرات فنية مركّبة على صور جوية حقيقية للموقع. المساحات المذكورة تخص نماذج المخططات المعروضة. مخططات الطوابق في المجسّم المقطعي تتبع مخطط التصميم التفصيلي للمعماري لكل طابق. الإطلالة من كل طابق مبنية على صورة جوية حقيقية 360° التُقطت من الموقع على ارتفاع 81 م فوق الأرض، وهي استرشادية. التشطيبات الداخلية للوحدات تتبع جدول التصميم التفصيلي لمصمم الديكور الداخلي، وهي خاضعة لاعتماد العينات والبدائل المعتمدة. شكل الأثاث وتنسيقه والديكور والردهات وواجهات الأبراج وإضاءة الليل في الجولة الداخلية استرشادية.", cutHint: "اسحب للتدوير · مخطط الطابق للمعماري", cutHintP: "اسحب للتدوير · الدور الأرضي والمنصة من مخططات المهندس المعماري", to3d: "عرض المجسّم الثلاثي الأبعاد", toPhoto: "عرض الفيلم الواقعي", rangeJoin: " و", m3d: "ثلاثي الأبعاد", mTop: "من الأعلى", mWalk: "تجوّل في الداخل", mView: "الإطلالة", day: "نهار", night: "ليل", nightNote: "إضاءة الليل محاكاة", sides: "جهات أخرى", sidePrev: "الجهة السابقة", sideNext: "الجهة التالية", flUp: "طابق للأعلى", flDown: "طابق للأسفل", hintWalk: "الأسهم أو القرص للمشي · اسحب للنظر · ▼ ▲ لتغيير الطابق · التشطيبات حسب التصميم الداخلي · الأثاث والديكور استرشاديان",
    hintReal: "اضغط على رمز الغرفة للانتقال إليها مباشرة",
  },
};

Object.assign(T, MORE);   // French, Chinese, Russian, Hindi and Swahili: see lang.js
// The language comes from a link (?lang=fr), else the visitor's last choice, else English.
const asked = new URLSearchParams(location.search).get("lang");
// Home only: the page is the home finder alone. The rest of the site is switched off unless the address ends in ?full.
const SOLO = !new URLSearchParams(location.search).has("full");
document.documentElement.classList.toggle("solo", SOLO);
let lang = T[asked] ? asked : localStorage.getItem("jabali-lang");
if (!T[lang]) lang = "en";
const t = (k) => T[lang][k] ?? T.en[k] ?? k;
const floorText = (n) => n === PODIUM ? t("podium") : n === GROUND ? t("ground") : (T[lang].floorN ?? `${t("floorLbl")} {n}`).replace("{n}", LV(n));   // "Floor 18"
const levelMark = (n) => (n === PODIUM ? "P" : n === GROUND ? "G" : LV(n));   // as on the lift's button
const ofText = (n) => (T[lang].ofN ?? `${t("of")} {n}`).replace("{n}", n);              // "of 31"
const pad2 = (n) => String(n).padStart(2, "0");

// ---------------------------------------------------------------------------
// Home finder
// ---------------------------------------------------------------------------
const floorMin = (i = tower) => (i ? 7 : 6);   // the first floor of homes: level 1 on the architect's sheets in the 31-storey tower; in the other level 1 is the residents' club, and homes begin on level 2
const PODIUM = 5;   // the podium itself
const LV = (n) => n - 5;   // floors are counted from the ground inside the site; people are shown the architect's level number
const GROUND = PODIUM - 1;      // and the ground floor below it, with its court: the lowest level on offer
let home = 1, wish = 1, tower = 0, floor = 18;   // wish: the type of home last asked for; home: the one on show, the nearest to it that the level has
let opened = false, viewing = false;   // a home has been chosen: its floor and plan are open; and the visitor is looking out from its balcony
let time = 0;           // the time of day on the slider: 0 by day, 1 after dark
const night = () => time > 0.5, onPodium = () => floor <= PODIUM;   // on either of the two levels in the open
let homeFloor = 18;     // the level of homes last looked at, to go back to from the podium
let folded = false;     // the bar along the bottom put away while walking or looking out
let tips = false, tipTimer = 0; const told = new Set();   // the line of guidance: on show by itself once for each way of looking, afterwards behind "?"
let lockY = null;       // while the visitor walks inside, the page is held here: the level changes only from the floor arrows
let topView = false, walking = false, side = 0;   // the open floor seen from straight above; the visitor walking inside it; which face of the tower the balcony view looks from
const MODES = [["3d", "m3d"], ["top", "mTop"], ["walk", "mWalk"], ["view", "mView"]];
function setMode(m) { bones = false; opened = true; topView = m === "top"; walking = m === "walk"; viewing = m === "view"; side = 0; lockY = walking ? scrollY : null; folded = (walking || viewing) && (innerWidth <= 820 || told.has(way())); tell(); drawFinder(); }
const way = () => (bones ? "bones" : walking ? "walk" : viewing ? "view" : topView ? "top" : opened ? "3d" : "all") + (onPodium() ? "P" : "");
function tell() {   // says once how to move here; the first time in a room the bar stays up for as long, then folds away
  clearTimeout(tipTimer); tips = false; if (told.has(way())) return; told.add(way()); tips = true;
  const end = () => { if ($(".dock").matches(":hover")) return void (tipTimer = setTimeout(end, 2500)); tips = false; if (walking || viewing) folded = true; drawFinder(); }; tipTimer = setTimeout(end, 8000);
}
// the walk's note on the rooms' signs
function realHint() {
  if (REAL[tower + ":" + HOMES[home].id]) return " · " + t("hintReal");
  return "";
}
// Every level has its own homes, so the level and the type are kept in step: choosing a type goes to the nearest level that has
// it; going to another level keeps the type if that level has it, and shows the nearest size if not.
function fitHome(byTower) {
  if (!sect || onPodium()) return;
  if (!byTower && !sect.has(tower, HOMES[wish].id)) tower = [0, 1].find((i) => sect.has(i, HOMES[wish].id)) ?? tower;
  const on = (i) => sect.has(tower, HOMES[i].id, floor);
  home = on(wish) ? wish : HOMES.map((h, i) => i).filter(on).sort((a, b) => Math.abs(a - wish) - Math.abs(b - wish))[0] ?? home;   // the nearest size that level has
}
// inside the home of type i, on its first realistic spot: in this tower if its rooms are rendered there, else in the one where they are
function goInside(i) {
  wish = home = i;
  const id = HOMES[i].id;
  if (onPodium()) jumpTo(homeFloor);
  if (sect && !sect.has(tower, id, floor)) {   // not on this level: to the furnished show home's tower if it is there, else to the nearest level with one
    if (!REAL[tower + ":" + id] && REAL[1 - tower + ":" + id]) tower = 1 - tower;
    if (!sect.has(tower, id)) tower = 1 - tower;
    const f = sect.near(tower, id, Math.min(floor, TOWERS[tower].floors)); if (f && f !== floor) jumpTo(f);
  }
  fitHome(false); setMode("walk"); sect?.first();
}
function closeHome() { amen = bones = false; opened = viewing = walking = topView = false; side = 0; lockY = null; folded = false; drawFinder(); }
// the lift: the page is scrolled to where the given floor sits in this chapter
function goFloor(f) {
  const top = TOWERS[tower].floors, k = (clamp(f, GROUND, top) - GROUND) / (top - GROUND);
  const y = Math.round(SOLO ? tops[4] + soloSpan() * (0.01 + 0.58 * k) / 0.6 : tops[4] + heights[4] * (0.22 + 0.58 * k));
  if (walking) lockY = y;
  scrollTo(0, y);
}
function jumpTo(f) { if (!onPodium()) homeFloor = floor; goFloor(f); sy = scrollY; floor = f; }   // at once, without passing the levels between
function goPodium(f = PODIUM) { jumpTo(f); setMode("walk"); sect?.first(); }
// the shared places, on the podium garden and on the ground floor
const STRUCT = false;   // the "Structure" button: left out of this phase, true brings it back
let bones = false, windAt = 0.55;   // the towers shown as their structure alone, and how hard the wind blows on it
const WINDS = [[0, "wCalm"], [0.55, "wBreeze"], [1, "wStrong"]];
let amen = false, placeAt = "";   // the row of shared places is open; the one the visitor stands at
const SHARED = [["pod-pool", "rPool", PODIUM], ["club-gym", "rGym", PODIUM], ["club-sauna", "rSauna", PODIUM], ["club-play", "rKids", PODIUM], ["club-games", "rGames", PODIUM], ["club-work", "rCowork", PODIUM], ["club-meet", "rMeeting", PODIUM], ["pod-bar", "rBar", PODIUM], ["pod-garden", "rGarden", PODIUM], ["gf-court", "rCourt", GROUND], ["gf-play", "rPlay", GROUND], ["lobby-desk", "rLobby", GROUND], ["lobby-cafe", "rCafe", GROUND], ["lobby-lift", "rLift", GROUND]];
function goPlace(id) {
  const f = SHARED.find((q) => q[0] === id)?.[2]; if (!f) return; amen = true;
  if (walking && floor === f) { sect?.goSpot(id); clearTimeout(tipTimer); tips = false; folded = true; drawFinder(); return; }
  sect?.landAt(id); jumpTo(f); setMode("walk");
}
function toLevel(f) { if (f > PODIUM && f < floorMin()) f = f < floor ? PODIUM : floorMin(); goFloor(f);   // the club's level is reached from the podium
  if (walking && sect && (f <= PODIUM || floor <= PODIUM || sect.plan(tower, f) === sect.plan(tower, floor))) sect.first(); }
// what the card beside the plan says of the home on show
function homeCard() {
  const h = HOMES[home]; if (!h.sheet) return h;
  const no = (sect?.unit(tower, h.id)?.no || PLAN_INDEX.find((e) => e.types.includes(h.id) && e.t === tower)?.homes.find((q) => q[1] === h.id)[0] || "B-2407").replace("B-25", "B-24"), all = PLAN_INDEX.flatMap((e) => e.homes), rows = [no, no.replace("B-24", "B-25")].filter((v, i, a) => a.indexOf(v) === i).map((v) => all.find((q) => q[0] === v)).filter(Boolean);
  const sum = (k) => Math.round(rows.reduce((n, q) => n + q[k], 0) * 10) / 10, LV0 = LV(floor), pair = LV0 >= 24 && LV0 <= 29 ? LV0 - (LV0 % 2) : 24;
  return { id: h.id, no: h.id === "duplex" ? no.replace("B-24", "B-" + pair) : no, total: Math.round((sum(2) + sum(3)) * 10) / 10, apt: sum(2), bal: sum(3), plan: `media/plan-${no}.png` };
}
let shownPodium = 0, shownFloor = -1, shownHint = "", shownCard = "", shownKey = "";
function drawFinder() {
  const pod = onPodium();
  if (floor <= 6 && viewing) viewing = false;   // the podium and level 1 have no balconies to look out from
  shownPodium = pod ? floor : 0;
  // the row below holds the sizes of home, or, once "Amenities" is pressed, every shared place: one press goes straight there
  $("#finder").classList.toggle("shared", amen || pod); $("#finder").classList.toggle("bones", bones);
  if (bones) $("#tabs").innerHTML = WINDS.map(([v, k]) => `<button data-wind="${v}" class="${v === windAt ? "on" : ""}">${t(k)}</button>`).join("") + `<span class="heat"><i>${t("wLight")}</i><b></b><i>${t("wHeavy")}</i></span>`;
  else if (amen || pod) $("#tabs").innerHTML = SHARED.map(([id, name]) => `<button data-place="${id}"${id === placeAt ? ' class="on"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon[iconOf[name] || "star"]}"/></svg><span>${t(name)}</span></button>`).join("");
  else $("#tabs").innerHTML = HOMES.map((h, i) => `<button class="${opened && !pod && i === home ? "on" : ""}" data-i="${i}">${t(h.id)}</button>`).join("");
  $("#towerTabs").innerHTML = ["tower31", "tower20"].map((k, i) => `<button class="${!pod && !amen && !bones && i === tower ? "on" : ""}" data-i="${i}">${t(k)}</button>`).join("") + `<button class="${amen || pod ? "on" : ""}" data-amen aria-expanded="${amen || pod}">${t("amenities")}</button>` + (STRUCT ? `<button class="${bones ? "on" : ""}" data-frame aria-pressed="${bones}">${t("rStruct")}</button>` : "");
  const h = homeCard();
  $("#fTotal").textContent = h.total; $("#fApt").textContent = h.apt; $("#fBal").textContent = h.bal;
  $("#planImg").src = h.plan; $("#planImg").alt = t(h.id);
  $("#pcType").textContent = t(h.id);
  $("#fNote").textContent = h.no ? h.no + " · " + t("noteSheet") + " " + t("premium") : t("noteRange").replace("{r}", h.range.replace(" to ", t("rangeJoin"))) + t(h.parking ? "notePark" : "notePark0") + " " + t("premium");
  const mode = walking ? "walk" : viewing ? "view" : topView ? "top" : "3d";
  $("#modes").innerHTML = MODES.filter(([id]) => (!pod && floor > 6) || id !== "view").map(([id, k]) => `<button class="${id === mode ? "on" : ""}" data-m="${id}">${t(pod && id === "walk" ? (floor === GROUND ? "mWalkGf" : "mWalkPod") : k)}</button>`).join("");
  // one line of guidance in the bar, for whatever is on show
  $("#how").textContent = bones ? t("wNote2") : t(!opened ? "fHow" : walking ? (pod ? "hintPod" : "hintWalk") : viewing ? "hintView" : pod ? "cutHintP" : "cutHint") + (walking ? (pod ? "" : realHint()) : "") + (night() ? " · " + t("nightNote") : "");
  document.documentElement.classList.toggle("walklock", walking);
  $("#finder").classList.toggle("folded", folded && opened);
  $("#foldTxt").textContent = t(amen || pod ? "amenities" : "fTitle"); $("#finder").classList.toggle("tips", tips || bones); $("#tipBtn").setAttribute("aria-pressed", tips); for (const id of ["#closeHome", "#foldX"]) { $(id).title = t("fBack"); $(id).setAttribute("aria-label", t("fBack")); }
  $("#finder").classList.toggle("opened", opened);
  $("#finder").classList.toggle("podium", pod);
  $("#finder").classList.toggle("viewing", viewing);
  $("#finder").classList.toggle("walking", walking);
  shownFloor = -1; shownHint = ""; seatSwan();
}
// the Swan logo keeps its corner, and rises just enough to stand clear of any control that shows there
const SWAN = $(".swan"), BELOW = [".dock", "#sky", "#pad", "#modes", "#sides", "#planCard", "#foldUp", "#foldX"]; let swanTimer = 0;
function putSwan() {
  const s = SWAN.getBoundingClientRect(), foot = SWAN.offsetParent.getBoundingClientRect().bottom - parseFloat(getComputedStyle(SWAN).bottom); let top = foot;
  for (let again = 0; again < 3; again++) for (const id of BELOW) {
    const e = $(id); if (!e || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || +getComputedStyle(e).opacity < .05) continue;
    const r = e.getBoundingClientRect(); if (r.width && r.left < s.right + 8 && r.right > s.left - 8 && r.top < top + 10 && r.bottom > top - s.height - 10) top = r.top - 14;
  }
  SWAN.style.setProperty("--lift", Math.round(foot - top) + "px"); const f = $("#floor").getBoundingClientRect(), low = f.left < s.right && f.right > s.left ? f.bottom + 12 : 0;
  SWAN.classList.toggle("away", top - s.height < Math.max(low, innerHeight * .4));   // no room left: the controls come first
}
function seatSwan() { clearTimeout(swanTimer); swanTimer = setTimeout(() => { putSwan(); swanTimer = setTimeout(putSwan, 450); }, 30); }
addEventListener("resize", seatSwan); { const o = new ResizeObserver(seatSwan); for (const id of ["#finder", ".dock", "#sky"]) o.observe($(id)); }
$("#tabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && "wind" in b.dataset) { windAt = +b.dataset.wind; return drawFinder(); } if (b) "place" in b.dataset ? goPlace(b.dataset.place) : goInside(+b.dataset.i); });   // choosing a home goes straight inside it
$("#towerTabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if ("frame" in b.dataset) { const on = !bones; if (onPodium()) jumpTo(homeFloor); closeHome(); bones = on; return drawFinder(); } bones = false; if ("amen" in b.dataset) { amen = !(amen || onPodium()) || onPodium(); return drawFinder(); } amen = false; tower = +b.dataset.i; fitHome(true); if (onPodium()) { jumpTo(homeFloor); if (walking) return goInside(home); } drawFinder(); });
$("#modes").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) setMode(b.dataset.m);
});
// The time of day: a slider from noon to night, on show with the whole towers, on the podium, inside the homes and in their
// realistic pictures. The sun and the moon at its ends go straight there.
function setTime(v) {
  const was = night();
  time = clamp(v);
  const r = $("#time");
  if (Math.abs(r.value / 100 - time) > 0.004) r.value = Math.round(time * 100);
  r.setAttribute("aria-valuetext", t(time < 0.25 ? "day" : time > 0.75 ? "night" : "dusk"));
  $("#sky").style.setProperty("--t", time);
  if (was !== night()) drawFinder();
}
$("#time").addEventListener("input", (e) => { const v = e.target.value / 100; setTime(v < 0.03 ? 0 : v > 0.97 ? 1 : v); });
$("#time").addEventListener("pointerup", (e) => e.target.blur());   // so the arrow keys go back to walking
$("#sky").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b?.dataset.time) setTime(+b.dataset.time); });
$("#soundBtn").addEventListener("click", (e) => e.currentTarget.setAttribute("aria-pressed", sound.toggle()));
for (const id of ["#closeHome", "#foldX"]) $(id).addEventListener("click", closeHome);
$("#tipBtn").addEventListener("click", () => { clearTimeout(tipTimer); tips = !tips; drawFinder(); });
for (const id of ["#foldUp", "#foldDown"]) $(id).addEventListener("click", () => { clearTimeout(tipTimer); tips = false; folded = !folded; drawFinder(); });
// The lift. Standing in a car brings up its panel of levels; a level pressed there closes the doors, takes the car to
// that level and opens them again. The levels are the floors of homes of the tower the visitor is in.
const car = document.createElement("div");
car.id = "car";
car.innerHTML = '<span data-t="liftPick"></span><b id="carNow"></b><div id="carKeys"></div>';
document.body.appendChild(car);
let carOn = false, carTower = -1, carShown = -1;
function drawCar() {
  const top = TOWERS[tower].floors, rows = [];
  for (let f = floorMin(); f <= top; f += 6) rows.unshift(Array.from({ length: Math.min(6, top - f + 1) }, (_, i) => f + i));   // the highest levels along the top, as on a real panel
  rows.push([GROUND, PODIUM]);
  $("#carKeys").innerHTML = rows.map((r) => r.map((n) => `<button data-n="${n}" aria-label="${floorText(n)}">${levelMark(n)}</button>`).join("") + "<i></i>".repeat(6 - r.length)).join("");
  car.querySelector("span").textContent = t("liftPick");
  carTower = tower; carShown = -1;
}
$("#carKeys").addEventListener("click", (e) => {
  const b = e.target.closest("button"), n = b ? +b.dataset.n : 0;
  if (!b || n === floor || !sect || sect.riding()) return;
  if (sect.ride(() => (onPodium() || n <= PODIUM ? jumpTo(n) : goFloor(n)), () => floor === n)) b.classList.add("go");
});
function tickCar() {
  const on = !!sect && walking && sect.lift();
  if (on && onPodium() && tower) { tower = 0; fitHome(true); drawFinder(); }   // the lobby's lifts are the 31-storey tower's
  if (on !== carOn) { carOn = on; car.classList.toggle("on", on); document.documentElement.classList.toggle("incar", on); if (on) drawCar(); }
  if (!on) return;
  if (carTower !== tower) drawCar();
  const riding = sect.riding();
  if (carShown !== floor || !riding) {
    carShown = floor; $("#carNow").textContent = levelMark(floor);
    for (const b of $("#carKeys").children) if (b.dataset.n) { b.classList.toggle("on", +b.dataset.n === floor); if (!riding) b.classList.remove("go"); }
  }
}
// The realistic spots: a sign floats over every other spot of the home, or of the garden, with a picture of what is there.
// One press goes straight to it. No words on the screen: a screen reader hears the name of the room.
const signs = document.createElement("div"), SIGN = 44;
signs.id = "signs"; document.body.append(signs);
const icon = {
  lift: "M4.5 3.5h15v17h-15zM9 15.5V9M7 11l2-2 2 2M15 8.5V15M13 13l2 2 2-2",
  up: "M4 19.500h4v-4h4v-4h4v-4h4M5 10.500V4M2.500 6.500 5 4l2.500 2.500", down: "M4 7.500h4v4h4v4h4v4h4M18.500 4v7M16 8.500l2.500 2.500L21 8.500",
  sofa: "M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 12.5a1.8 1.8 0 0 1 3.6 0V14h10.8v-1.5a1.8 1.8 0 0 1 3.6 0V18H3zM5.5 18v1.5M18.5 18v1.5",
  bed: "M3 19v-6h18v6M3 16.5h18M5 13V7.5A1.5 1.5 0 0 1 6.5 6h11A1.5 1.5 0 0 1 19 7.5V13M7.5 13v-2.5h9V13",
  bath: "M3 12h18v1.5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0M8.3 7h3.4M7.5 18.5 7 20.5M16.5 18.5l.5 2",
  kitchen: "M5 11h12v5a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM17 12h1.5a2 2 0 0 1 0 4H17M8.5 8V5M11 8V4M13.5 8V5",
  balcony: "M3 13h18M3 20h18M5 13v7M9 13v7M12 13v7M15 13v7M19 13v7M12 9a3 3 0 0 0 0-6 3 3 0 0 0 0 6",
  water: "M3 9c2 0 2-1.5 4.5-1.5S10 9 12 9s2-1.5 4.5-1.5S19 9 21 9M3 13c2 0 2-1.5 4.5-1.5S10 13 12 13s2-1.5 4.5-1.5S19 13 21 13M3 17c2 0 2-1.5 4.5-1.5S10 17 12 17s2-1.5 4.5-1.5S19 17 21 17",
  glass: "M5 5h14l-7 8zM12 13v6M8.5 19.5h7M8 8h8",
  leaf: "M6 18C5 10 10 5 19 5c0 9-5 14-13 13zM5 20l8-8.5",
  lounger: "M3 15h11l6-7M5 15v4M14 15v4M3 12.5h9",
  roof: "M3 7h18M5 7v13M19 7v13M7 4v3M11 4v3M15 4v3M18 4v3",
  ball: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5v17M6 6c3 3 3 9 0 12M18 6c-3 3-3 9 0 12",
  slide: "M5 20V5h4v3c0 7 4 10 11 10v2M5 9h4M5 13h4",
  swing: "M4 20 8 4h8l4 16M10 4v10M14 4v10M9 14h6",
  bench: "M4 9h16M4 12.5h16M3 15.5h18M6 15.5V20M18 15.5V20",
  weight: "M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12M8.5 9v6M15.5 9v6",
  desk: "M4 6h16v9H4zM9 19h6M12 15v4M7.5 9.5h5M7.5 12h3",
  people: "M8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM16 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM3.5 18.5c0-3 2-5 4.5-5s4 1.6 4 4c0-2.4 1.5-4 4-4s4.5 2 4.5 5",
  steam: "M5 19h14M7 15.5h10M8 4c-1.5 2 1.5 3.5 0 7M12 4c-1.5 2 1.5 3.5 0 7M16 4c-1.5 2 1.5 3.5 0 7",
  pad: "M8 8h8a5 5 0 0 1 5 5c0 3-1 5-2.6 5-1.7 0-2-2.5-3.9-2.5h-5C7.600 15.5 7.300 18 5.600 18 4 18 3 16 3 13a5 5 0 0 1 5-5zM8 10.500v3M6.500 12h3M15.500 12h.01M17.500 11h.01",
  bell: "M4 17.5h16M5.500 17.500a6.500 6.500 0 0 1 13 0M12 11V8.500M10.500 8.500h3",
  cup: "M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10.500h1.500a2 2 0 0 1 0 4H16M8.500 6V4M12 6V4M4 20.500h13",
  star: "M12 3l1.8 7.2L21 12l-7.2 1.8L12 21l-1.8-7.2L3 12l7.2-1.8z",
};
const iconOf = { rLiving: "sofa", rBedroom: "bed", rBed2: "bed", rBed3: "bed", rBath: "bath", rKitchen: "kitchen", rBalcony: "balcony", rPool: "water", rBar: "glass", rGarden: "leaf", rLounge: "sofa", rLoungers: "lounger", rPergola: "roof", rCourt: "ball", rPlay: "slide", rSwing: "swing", rBench: "bench", rGym: "weight", rCowork: "desk", rMeeting: "people", rSauna: "steam", rGames: "pad", rKids: "slide", rLobby: "bell", rCafe: "cup", rLift: "lift", rStudio: "bed", rBed4: "bed", rBed5: "bed", rBed6: "bed", rOffice: "desk", rLiving2: "sofa", rBilliard: "star", rSpa: "water", rUp: "up", rDown: "down" };
const roomText = (k) => (/^rBed[4-9]$/.test(k) ? t("rBed3").replace(/[3٣]/, k.at(-1)) : t(k));
function tickSpots() {
  const s = sect && walking ? sect.spots() : { tags: [], to: "" }, put = [], outside = onPodium();
  if (outside && (s.at || "") !== placeAt) { placeAt = s.at || ""; for (const b of $("#tabs").children) b.classList.toggle("on", b.dataset.place === placeAt); }
  const edge = { "-1": 0, 1: 0 }, clear = (q) => !put.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < SIGN + 2);
  s.tags.sort((a, b) => a.far - b.far);   // the nearest first
  for (const q of s.tags) if (q.side && edge[q.side] < (outside ? 4 : 7)) { q.x = q.side < 0 ? SIGN / 2 + 8 : vw - SIGN / 2 - 8; q.y = vh * 0.4 + edge[q.side]++ * (SIGN + 6); put.push(q); }
  for (const q of s.tags) if (!q.side) {   // one that would cover another moves aside
    q.x = clamp(q.x, SIGN / 2 + 8, vw - SIGN / 2 - 8);
    for (let k = 0, x = q.x, y = q.y; k < 9; k++) {   // indoors to the left or right, outdoors above it, as pins on a map
      if (outside) q.y = y - k * (SIGN + 4); else q.x = x + Math.ceil(k / 2) * (k % 2 ? 1 : -1) * (SIGN + 4);
      if (clear(q)) { put.push(q); break; }
    }
  }
  while (signs.children.length < put.length) signs.append(document.createElement("button"));
  for (let i = 0; i < signs.children.length; i++) {
    const b = signs.children[i], q = put[i]; b.hidden = !q; if (!q) continue;
    if (b.dataset.spot !== q.id || b.lang !== lang) { b.dataset.spot = q.id; b.lang = lang; b.setAttribute("aria-label", t("spotsL") + ": " + roomText(q.name)); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon[iconOf[q.name] || "star"]}"/></svg>` + (/\d$/.test(q.name) ? `<i aria-hidden="true">${q.name.at(-1)}</i>` : ""); }
    b.classList.toggle("wait", q.id === s.to); b.classList.toggle("off", !!q.side);
    b.style.transform = `translate(${(q.x - SIGN / 2).toFixed(1)}px,${(q.y - SIGN / 2).toFixed(1)}px)`;
  }
}
signs.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const r = b.getBoundingClientRect(); sect?.goSpot(b.dataset.spot, r.left + SIGN / 2, r.top + SIGN / 2); b.blur(); });
$("#flUp").addEventListener("click", () => toLevel(floor + 1));   // inside, a level pressed also brings the visitor back to the first realistic spot
$("#flDown").addEventListener("click", () => toLevel(floor - 1));
$("#zoomIn").addEventListener("click", () => sect?.lens(1));
$("#zoomOut").addEventListener("click", () => sect?.lens(-1));
addEventListener("keydown", (e) => { if (!sect || e.ctrlKey || e.metaKey || (e.target instanceof Element && e.target.closest("input,textarea,select"))) return; if (e.key === "+" || e.key === "=") sect.lens(1); else if (e.key === "-" || e.key === "_") sect.lens(-1); });
$("#sideNext").addEventListener("click", () => side++);
$("#sidePrev").addEventListener("click", () => side--);
// the pad: push it forward or back to walk, to either side to turn
{
  const pad = $("#pad"), knob = $("#pad i");
  let id = null;
  const push = (e) => {
    const r = pad.getBoundingClientRect(), R = r.width / 2, x0 = (e.clientX - r.left - R) / R, y0 = (e.clientY - r.top - R) / R, l = Math.max(1, Math.hypot(x0, y0)), x = x0 / l, y = y0 / l;
    knob.style.transform = `translate(${x * R * 0.58}px,${y * R * 0.58}px)`;
    sect?.steer(Math.abs(y) > 0.18 ? -y : 0, Math.abs(x) > 0.25 ? -x : 0);
  };
  pad.addEventListener("pointerdown", (e) => { id = e.pointerId; try { pad.setPointerCapture(id); } catch {} push(e); e.preventDefault(); });
  pad.addEventListener("pointermove", (e) => { if (e.pointerId === id) push(e); });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(ev, () => { id = null; knob.style.transform = ""; sect?.steer(0, 0); });
}

// ---------------------------------------------------------------------------
// Language
// ---------------------------------------------------------------------------
function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  $$("[data-t]").forEach((el) => (el.innerHTML = t(el.dataset.t)));
  for (const [id, k] of [["#flUp", "flUp"], ["#flDown", "flDown"], ["#sideNext", "sideNext"], ["#sidePrev", "sidePrev"], ["#time", "dayTime"], ["#sunBtn", "day"], ["#moonBtn", "night"], ["#soundBtn", "sound"], ["#zoomIn", "zoomIn"], ["#zoomOut", "zoomOut"]]) $(id).setAttribute("aria-label", t(k));
  $("#langMenu").innerHTML = LANGS.map(([id, name]) => `<li><button lang="${id}" data-lang="${id}" class="${id === lang ? "on" : ""}">${name}</button></li>`).join("");
  if (FONTS[lang] && !$(`link[data-font="${lang}"]`)) {   // the script's own typefaces, fetched the first time it is chosen
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.dataset.font = lang; l.href = `https://fonts.googleapis.com/css2?${FONTS[lang]}&display=swap`;
    document.head.append(l);
  }
  $("#amenList").innerHTML = t("amen").map((a) => `<li>${a}</li>`).join("");
  $("#places").innerHTML = PLACES.map((p) => `<li><div>${t(p.id)}<span>${t(p.id + "S")}</span></div><b>${p.min} ${t("min")}</b></li>`).join("");
  $("#labels").innerHTML = PLACES.map((p) => `<div data-id="${p.id}">${t(p.id)}<b>${p.min} ${t("min")}</b></div>`).join("");
  $("#rail").innerHTML = RAIL.map((k, i) => `<button data-go="${i === 0 ? 0 : i + 0.45}"><span>${t(k)}</span><i>${pad2(i + 1)}</i></button>`).join("");
  $("#toggle3d").textContent = t(document.body.classList.contains("photo") ? "to3d" : "toPhoto");
  photo.setText([t("tower31"), t("tower20")]);
  sect?.setText({ studio: t("studio"), "1br": t("1br"), "2br": t("2br"), "3br": t("3br"), duplex: t("duplex"), penthouse: t("penthouse"), office: t("rOffice"), m2: { ar: "م²", ru: "м²" }[lang] });
  drawFinder();
  measure();
}
// The top bar keeps only the name, the maker's line and one menu button; the links, languages and the call button open from it.
const menu = (open) => { $("#menu").hidden = !open; $("#burger").setAttribute("aria-expanded", open); };
$("#burger").addEventListener("click", (e) => { e.stopPropagation(); menu($("#menu").hidden); });
$("#langMenu").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  lang = b.dataset.lang; localStorage.setItem("jabali-lang", lang);
  if (asked) history.replaceState(null, "", location.pathname + location.hash);   // the link's language no longer applies
  menu(false); applyLang();
});
addEventListener("click", (e) => { if (!e.target.closest("#menu") || e.target.closest("a")) menu(false); });   // a press outside, or on one of its links, shuts it
addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#menu").hidden) { menu(false); $("#burger").focus(); } });
addEventListener("scroll", () => { if (!$("#menu").hidden) menu(false); }, { passive: true });

// ---------------------------------------------------------------------------
// Scroll timeline. u runs 0..7 across the seven chapters of the film.
// ---------------------------------------------------------------------------
const chapters = $$(".ch"), film = $("#film");
let tops = [], heights = [], filmEnd = 0, vw = innerWidth, vh = innerHeight;
function measure() {
  vw = $("#cut").clientWidth || innerWidth; vh = $("#cut").clientHeight || innerHeight;
  chapters.forEach((c, i) => { tops[i] = c.offsetTop; heights[i] = c.offsetHeight; });
  filmEnd = film.offsetTop + film.offsetHeight;
}
const soloSpan = () => Math.max(1, heights[4] - vh);   // home only: the whole length of the page is the lift
function goTo(u) {
  if (SOLO) return;
  const i = Math.min(chapters.length - 1, Math.floor(u));
  scrollTo({ top: tops[i] + heights[i] * (u - i), behavior: "smooth" });
}
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-go]");
  if (lockY !== null && (g || e.target.closest('a[href^="#"]'))) closeHome();   // a link to another part of the page ends the walk
  if (g) { e.preventDefault(); if (SOLO) closeHome(); else goTo(+g.dataset.go); }   // home only: the name in the bar goes back to the towers
}, true);
// While the visitor walks inside a home the page does not scroll, so the wheel, a swipe or the keyboard cannot change the level.
addEventListener("wheel", (e) => { if (lockY !== null && !(e.target instanceof Element && e.target.closest("#menu,.modal"))) e.preventDefault(); }, { passive: false });
addEventListener("scroll", () => { if (lockY !== null && Math.abs(scrollY - lockY) > 1) scrollTo(0, lockY); });

// What is on screen when, in units of u. [fade-in start, fully in, start fading, gone]
const SHOW = { 0: [-1, -1, 0.42, 0.6], 1: [1.08, 1.22, 1.82, 1.96], 2: [2.08, 2.22, 2.84, 2.97], 3: [3.08, 3.22, 3.86, 3.99], 4: [4.06, 4.2, 4.84, 4.97], 5: [5.0, 5.08, 5.26, 5.38], 6: [6.18, 6.3, 9, 9] };
const vis = (u, [a, b, c, d]) => Math.min(seg(u, a, b), 1 - seg(u, c, d));

// ---------------------------------------------------------------------------
// The two films. The photoreal one is the default; the 3D model is kept as an alternative.
// ---------------------------------------------------------------------------
const canvas = $("#gl");
const photo = createPhoto($("#photo"));
photo.setPlaces(PLACES);
// The section model: a live 3D cut through the towers, shown over the photographs while the towers rise and in the home finder.
let sect = null;
try { sect = createSection($("#cut"), $("#cutShade")); }
catch (err) { console.warn("Section model unavailable, using the photographs only.", err); }
fitHome(true);
// A double press on a level of a tower goes straight inside that level; on an open floor, or beside the towers, it steps into the floor already chosen.
if (sect) sect.onFloor = (f) => goFloor(f);   // up or down the stairs of a duplex
if (sect) sect.onSplash = (p) => sound.splash(p);
if (sect) sect.onDouble = (hit) => {
  if (!$("#finder").classList.contains("on")) return;
  if (hit && !opened) {
    if (hit.tower < 0) return goPodium(hit.tower === -2 ? GROUND : PODIUM);
    if (hit.tower !== tower) { tower = hit.tower; fitHome(true); }
    goFloor(hit.floor);
  }
  setMode("walk");
};
let scene = null;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
function start3d() {
  try { scene = createScene(canvas); scene.setPlaces(PLACES); return true; }
  catch (err) { console.warn("3D unavailable, staying on the photoreal film.", err); scene = null; return false; }
}
function setView(v) {
  if (v === "3d" && !scene && !start3d()) v = "photo";
  document.body.classList.toggle("photo", v === "photo");
  $("#toggle3d").textContent = t(v === "photo" ? "to3d" : "toPhoto");
  localStorage.setItem("jabali-view", v);
  scene?.resize();
}
$("#toggle3d").addEventListener("click", () => setView(document.body.classList.contains("photo") ? "3d" : "photo"));

let sy = scrollY, mx = 0, my = 0, tmx = 0, tmy = 0, cardK = 0;
addEventListener("pointermove", (e) => { tmx = e.clientX / innerWidth - 0.5; tmy = e.clientY / innerHeight - 0.5; });
// A phone's screen changes size as its address bar comes and goes and when it is turned, and the window's own figures can lag behind.
// So the pictures follow the box they stand in. A new width counts at once, a new height when it has come to rest; until then the
// picture is cropped a little (object-fit in index.html), never stretched.
let fitW = $("#cut").clientWidth, fitH = $("#cut").clientHeight, fitAt = 0;
const refit = () => { fitW = $("#cut").clientWidth; fitH = $("#cut").clientHeight; measure(); scene?.resize(); photo.resize(); sect?.resize(); if (lockY !== null) goFloor(floor); };
const boxed = () => { const w = $("#cut").clientWidth, h = $("#cut").clientHeight; clearTimeout(fitAt); if (w !== fitW) refit(); else if (h !== fitH) fitAt = setTimeout(refit, 140); };
addEventListener("resize", boxed); new ResizeObserver(boxed).observe($("#cut"));

const els = {
  copies: $$("#stage [data-ch]").map((el) => ({ el, ch: +el.dataset.ch })),
  inside: $("#inside"), flash: $("#flash"), floor: $("#floor"), floorN: $("#floorN"), floorOf: $("#floorOf"), floorTicks: $("#floorTicks i"),
  cutHint: $("#cutHint"), cutKey: $("#cutKey"), rail: $("#rail"), top: $("#top"), turn: $("#turn"), design: $("#design"), turnBar: $("#turnBar"),
};
const lab = {};

let lensShown = 0;
function frame(now) {
  requestAnimationFrame(frame);
  tickCar(); tickSpots(); { const mm = sect?.lens?.(); if (mm && mm !== lensShown) { $("#lens").textContent = lensShown = mm; $("#zoomOut").disabled = mm === 10; $("#zoomIn").disabled = mm === 70; } }
  sy += (scrollY - sy) * (reduce ? 1 : 0.11);
  if (Math.abs(scrollY - sy) < 0.3) sy = scrollY;
  mx += (tmx - mx) * 0.05; my += (tmy - my) * 0.05;

  let u = 0, uCam = 0;
  if (SOLO) { u = 4.21 + 0.6 * clamp((sy - tops[4]) / soloSpan()); uCam = 5; }   // home only: the page runs from the lowest level of homes to the highest
  else for (let i = 0; i < chapters.length; i++) {
    const p = clamp((sy - tops[i]) / heights[i]);
    u += p;
    // the camera eases inside each chapter, so every chapter starts and ends on a held shot
    uCam += i === 5 ? ease(seg(p, 0.1, 0.78)) : i === 6 ? ease(seg(p, 0, 0.34)) : i === 4 ? ease(seg(p, 0, 0.3)) : ease(p);
  }
  const inFilm = sy < filmEnd - 2;

  // text layers
  const shift = 0;   // nothing stands beside the model any more, so the legacy 3D film stays centred
  let finder = 0;    // how far the home finder is in
  for (const { el, ch } of els.copies) {
    const o = vis(u, SHOW[ch]);
    el.style.opacity = o;
    el.classList.toggle("on", o > 0.02); if (el.id === "finder" && o > 0.9 && !told.size && $("#loader")?.classList.contains("done")) { tell(); drawFinder(); }
    el.style.transform = `translateY(${(1 - o) * 18}px)`;
    if (el.id === "finder") finder = ease(o);
  }
  // in the home finder, scrolling is the lift: down the page climbs the tower, up the page comes back down
  const topFloor = TOWERS[tower].floors;
  const choosing = u > 4 && u < 5;
  if (choosing) { floor = Math.round(GROUND + (topFloor - GROUND) * seg(u, 4.22, 4.8)); if (floor > PODIUM && floor < floorMin()) floor = floorMin(); }
  else if (opened) closeHome();   // leaving the home finder closes the home
  if (choosing && (onPodium() ? floor : 0) !== shownPodium) { if (onPodium() && !shownPodium) homeFloor = floorMin(); drawFinder(); }
  if (choosing && !onPodium()) { const was = home, low = floor <= 6; fitHome(true); const card = home + ":" + tower + ":" + low + ":" + (HOMES[home].sheet ? sect?.unit(tower, HOMES[home].id)?.no + floor : ""); if (card !== shownCard) { shownCard = card; drawFinder(); }
    if (sect) { const on = sect.plan(tower, floor); if (on !== shownKey) { shownKey = on; for (const b of els.cutKey.querySelectorAll("b")) b.parentNode.style.display = sect.has(tower, b.dataset.t === "rOffice" ? "office" : b.dataset.t, floor) ? "" : "none"; } } }
  if (floor !== shownFloor) { shownFloor = floor; $("#fStep").textContent = onPodium() ? t(floor === GROUND ? "gfStep" : "podStep") : t("fOpen").replace("{n}", LV(floor)); $("#pcFloor").textContent = floorText(floor); $("#flNow").textContent = levelMark(floor); }
  const onPlan = opened && !viewing && !walking && !onPodium();   // the plan is on show, with its card beside it
  cardK += ((onPlan ? 1 : 0) - cardK) * 0.08;
  if (u > 3.2) sect?.prepare();   // the photograph of the surroundings is fetched just before it is needed
  const flash = Math.min(seg(u, 5.6, 5.76), 1 - seg(u, 6.02, 6.14));
  els.flash.style.opacity = flash;
  const ins = Math.min(seg(u, 5.72, 5.82), 1 - seg(u, 5.99, 6.1));
  els.inside.style.opacity = ins; els.inside.classList.toggle("on", ins > 0.05);

  const struct = seg(u, 2.05, 2.9);
  const narrow = innerWidth < 820, dir = lang === "ar" ? -1 : 1;
  const rising = u > 2.03 && u < 2.98, showFloor = rising || (finder > 0.5 && (narrow || !onPlan));   // with a home open on a wide screen, its card carries the floor
  els.floor.style.opacity = showFloor ? 1 : 0;
  els.floor.classList.toggle("pick", !rising && u > 3.5);
  const isPhoto = document.body.classList.contains("photo");
  if (showFloor) {
    const of = LV(rising ? TOWERS[0].floors : topFloor);
    const n = !rising ? floor : isPhoto ? (sect || photo).floorAt(struct) : Math.min(TOWERS[0].floors, Math.floor(struct * (TOWERS[0].floors + 0.6)));
    const pod = !rising && n <= PODIUM, txt = pod ? levelMark(n) : n > PODIUM ? pad2(LV(n)) : n > GROUND - 2 ? "P" : "G", ofTxt = pod ? floorText(n) : ofText(of);
    if (els.floorN.textContent !== txt) els.floorN.textContent = txt;
    if (els.floorOf.textContent !== ofTxt) els.floorOf.textContent = ofTxt;
    els.floorTicks.parentNode.style.width = of * 5 + "px";
    els.floorTicks.style.width = n * 5 + "px";
  }

  const step = Math.min(6, Math.floor(u + 0.02));
  $$("button", els.rail).forEach((b, i) => b.classList.toggle("on", i === step));
  els.rail.classList.toggle("off", !inFilm || flash > 0.4 || (innerWidth < 820 && finder > 0.05));
  const paper = !inFilm && onPaper();
  els.top.classList.toggle("solid", inFilm ? flash > 0.6 : paper);
  els.top.classList.toggle("dim", !inFilm && !paper);   // over the dark sections the bar gets a dark backing, so nothing shows through the menu

  // the film behind the text
  const pick = u > 4.12 && u < 4.9 && !onPodium() ? { tower, floor, label: floorText(floor) } : null;
  const view = isPhoto ? photo : scene;
  // the section model takes over while the towers rise (chapter 3) and while a home is being chosen (chapter 5)
  const cutOn = isPhoto && sect && inFilm ? Math.max(Math.min(seg(u, 2.0, 2.1), 1 - seg(u, 2.9, 3.0)), u > 4 && u < 5 ? finder : 0) : 0;
  sect?.set({
    vis: cutOn, struct, dir, mx,
    // the model itself fades faster than the dark backdrop, so it never ghosts over the photograph
    model: u > 4 && u < 5 ? finder : Math.min(seg(u, 2.04, 2.1), 1 - seg(u, 2.86, 2.94)),
    pick: choosing ? { tower: bones && !opened ? 0 : tower, floor: bones && !opened ? 17 : floor, podium: onPodium() && !(bones && !opened), ground: floor === GROUND, frame: bones && !opened, wind: windAt, type: HOMES[home].id, open: opened, top: topView, walk: walking, view: viewing, side, label: floorText(floor) } : null,
    night: choosing ? time : 0,
    shift: narrow ? 0 : (0.08 * (1 - finder) + 0.09 * cardK * finder) * dir,   // beside the words while the towers rise, centred in the home finder, clear of the plan once a home is open
    lift: narrow ? 0.07 + finder * (0.07 + 0.08 * cardK) : finder * 0.07,      // raised clear of the bar along the bottom
  });
  // the sound of wherever the visitor is, once it is switched on
  if (sound.on) {
    const r = sect?.real(), g = sect?.yard()?.garden, high = !choosing || !opened || !(walking || viewing), deck = floor === PODIUM && onPodium() && !high;
    sound.update({ out: high || viewing || onPodium(), night: choosing ? time : 0, high, pool: deck && r && g ? Math.hypot(r.at[0] + g.x - 37.4, r.at[1] + g.z + 6) : undefined, lift: !!sect?.riding() });
  }
  // the line of guidance above the model belongs to the chapter where the towers rise; in the home finder the bar along the bottom carries it
  if (shownHint !== "cutHint") { shownHint = "cutHint"; els.cutHint.textContent = t("cutHint"); }
  els.cutHint.style.opacity = cutOn > 0.7 && !choosing ? 1 : 0;
  els.cutHint.style.left = els.cutKey.style.left = narrow ? "" : 50 + (8 * (1 - finder) + 9 * cardK * finder) * dir + "%";   // sits above the model
  els.cutKey.style.opacity = cutOn > 0.7 && (!choosing || (onPlan && !narrow)) ? 1 : 0;   // the colour key belongs to the plan
  if (view && inFilm) {
    if (isPhoto) {
      photo.set({ u, cam: uCam, mx, my, dir, shift, struct, pick: sect ? null : pick, sect: !!sect, blue: seg(u, 0.62, 1.85), dusk: seg(u, 3.05, 3.72), arcs: seg(u, 6.3, 6.58) });
    } else {
      scene.set({
        u: uCam, time: now / 1000, mx, my,
        grid: seg(u, 0.25, 0.92),
        blue: seg(u, 1.05, 1.85),
        struct,
        facade: seg(u, 3.05, 3.72),
        crown: seg(u, 3.66, 3.84),
        lit: seg(u, 3.7, 3.95),
        shift: narrow ? 0 : shift * 0.19 * dir,
        lift: narrow ? shift * 0.2 : 0,
        pick,
        arcs: seg(u, 6.3, 6.58),
      });
    }
    view.arcScreen(lab);
    $$("#labels div").forEach((d) => {
      const p = lab[d.dataset.id];
      if (!p) return;
      d.style.opacity = p.on && u > 6.3 ? 1 : 0;
      d.style.left = p.x + "px"; d.style.top = p.y + "px";
    });
  }

  // turntable: scrub the architect's 360 render
  const r = els.design.getBoundingClientRect();
  if (!SOLO && !els.turn.getAttribute("src") && r.top < vh * 3) { els.turn.src = els.turn.dataset.src; els.turn.preload = "auto"; els.turn.load(); }   // fetched only when the visitor gets near it
  if (r.top < vh && r.bottom > 0 && els.turn.duration) {
    const p = clamp(-r.top / (r.height - vh));
    const want = p * (els.turn.duration - 0.05);
    if (Math.abs(els.turn.currentTime - want) > 0.02) els.turn.currentTime = want;
    els.turnBar.style.width = p * 100 + "%";
  }
}
// After the film, the top bar goes solid over the cream sections.
const papers = $$("section.paper");
function onPaper() {
  return papers.some((p) => { const r = p.getBoundingClientRect(); return r.top <= 40 && r.bottom > 40; });
}

// Background clips play only while they are on screen.
const io = new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause())), { threshold: 0.2 });
$$("video[data-auto]").forEach((v) => io.observe(v));

// Apartment tours and floor plan viewer
const player = $("#player"), pv = $("video", player), planView = $("#planView");
$$(".tour").forEach((b) => b.addEventListener("click", () => { pv.src = b.dataset.video; player.classList.add("on"); pv.play().catch(() => {}); }));
const openPlan = () => { $("img", planView).src = homeCard().plan.replace(".png", "-full.png"); planView.classList.add("on"); };
$("#plan").addEventListener("click", openPlan);
function closeModals() { player.classList.remove("on"); planView.classList.remove("on"); pv.pause(); pv.removeAttribute("src"); pv.load(); }
$$(".modal").forEach((m) => m.addEventListener("click", (e) => { if (e.target === m || e.target.closest(".x")) closeModals(); }));
addEventListener("keydown", (e) => e.key === "Escape" && closeModals());

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
applyLang();
// Sections after the film rise into place the first time they are seen.
if (!reduce && "IntersectionObserver" in window) {
  const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
  $$(".after .head, .amen figure, #amenList, .after .nums > div, .card, .credits li, .split > div:first-child, .phone, #contact .cta").forEach((el) => {
    el.classList.add("rv");
    el.style.transitionDelay = Math.min([...el.parentNode.children].indexOf(el), 5) * 70 + "ms";
    seen.observe(el);
  });
}
setView(!SOLO && localStorage.getItem("jabali-view") === "3d" && !reduce ? "3d" : "photo");
measure();
if (SOLO) { history.scrollRestoration = "manual"; goFloor(floor); sy = scrollY; }   // home only: the page opens part-way up the tower, with levels above and below
requestAnimationFrame(frame);
{
  let n = 0;
  const el = $("#loadN"), tick = setInterval(() => {
    n += 1; el.textContent = pad2(n);
    if (n >= 31) { clearInterval(tick); setTimeout(() => $("#loader").classList.add("done"), 250); }
  }, 42);
}
addEventListener("load", measure);
window.jabali = { goTo, state: () => ({ sy, tops, heights }), warp: (x, z, a) => sect && sect.warp(x, z, a), real: () => sect && sect.real(), deck: () => sect && sect.yard(), spots: () => sect && sect.spots(), goSpot: (id) => sect && sect.goSpot(id), place: goPlace, level: goPodium, floor: (i, f) => { if (i !== tower) { tower = i; } goFloor(f); }, plan: (i, f) => sect && [sect.plan(i, f), sect.made(i)], time: (v) => setTime(v), light: () => sect && sect.corner, fx: () => sect && sect.fx };
