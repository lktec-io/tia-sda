// Editable public-website content.
// Update times, links and descriptions here — the Home page and footer read from this file.

// Every TUCASA photo lives in /public/assets as tucasa1.jpg … tucasa9.jpg.
// Hosting serves /assets/*.jpg with `Cache-Control: no-cache` and the service worker
// fetches images network-first, so replacing a file (same name) shows on next refresh.
const photo = (n) => `/assets/tucasa${n}.jpg`;

// Photos behind Login & Registration (cross-fading).
export const studentPhotos = [photo(1), photo(2), photo(3), photo(9)];

// Open Bible showcase (bottom of Home). Local file first, Unsplash as fallback.
export const openBible = {
  image: '/assets/open-bible.jpg',
  fallback: 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?w=1600&q=80&fm=jpg&fit=crop',
  sw: 'Neno lako ni taa ya miguu yangu, na mwanga wa njia yangu.',
  en: 'Your word is a lamp for my feet, a light on my path.',
  ref: 'Zaburi 119:105'
};

// "Matukio & Matembezi • Gallery" — bilingual captions describe each photo.
export const galleryPhotos = [
  { src: photo(1), sw: 'Kwaya ikihudumu nje', en: 'The choir singing outdoors' },
  { src: photo(2), sw: 'Wimbo wa wawili', en: 'A duet in praise' },
  { src: photo(3), sw: 'Waimbaji watatu', en: 'Trio ministry' },
  { src: photo(4), sw: 'Sauti za ushindi', en: 'Voices of victory' },
  { src: photo(5), sw: 'Familia ya kwaya', en: 'Our choir family' },
  { src: photo(6), sw: 'Kipindi cha ushirika', en: 'Fellowship session' },
  { src: photo(7), sw: 'Mafundisho ya Neno', en: 'Learning the Word together' },
  { src: photo(8), sw: 'Kusikiliza kwa makini', en: 'Listening to the message' },
  { src: photo(9), sw: 'Ukumbi umejaa', en: 'A full fellowship hall' }
];

export const album = {
  title: 'Ameshinda',
  year: 2026,
  artist: 'TUCASA TIA Mbeya Choir',
  tagline: '2026 Official Album',
  // Served from /public/assets/choir.mp4
  videoSrc: '/assets/choir.mp4'
};

// Hero slideshow: every slide is ONE student photo locked to ONE scripture, so the
// photo behind the hero and the verse on the "Bible Verse" card change together.
// A slide whose photo fails to load is skipped automatically.
export const heroSlides = [
  {
    image: photo(1),
    en: 'The Lord is my shepherd; I shall not want.',
    sw: 'Bwana ndiye mchungaji wangu, sitapungukiwa na kitu.',
    ref: 'Zaburi 23:1'
  },
  {
    image: photo(2),
    en: 'Let everything that has breath praise the Lord.',
    sw: 'Kila mwenye pumzi na amsifu Bwana.',
    ref: 'Zaburi 150:6'
  },
  {
    image: photo(3),
    en: 'Remember the Sabbath day, to keep it holy.',
    sw: 'Ikumbuke siku ya Sabato, uitakase.',
    ref: 'Kutoka 20:8'
  },
  {
    image: photo(9),
    en: 'I will come again, and receive you unto myself.',
    sw: 'Nitakuja tena niwakaribishe kwangu.',
    ref: 'Yohana 14:3'
  }
];
export const HERO_SLIDE_INTERVAL_MS = 6000;

// Ultra-short Vision & Mission (auto-sliding cards above the footer).
// Confirm the wording with leadership.
export const churchIdentity = {
  vision: {
    en: 'A Christ-centred student family, ready for His return.',
    sw: 'Familia ya wanafunzi inayomtazama Kristo, tayari kwa kurudi Kwake.'
  },
  mission: {
    en: 'To make disciples of Jesus on campus.',
    sw: 'Kufanya wanafunzi wa Yesu chuoni.'
  }
};

// Hero headline (three beats) and the scripture strip in the top bar.
export const heroMotto = ['Follow Jesus', 'Embrace His Mission', 'Change the World'];
export const topBarNotices = [
  'Bible Reading • Usomaji wa Biblia',
  'Habari Mpya • Latest announcements below',
  'Vespers • Friday sunset',
  'Sabbath School • Saturday 9:00 AM',
  'Divine Service • Saturday 11:00 AM',
  'AY Programme • Saturday 3:30 PM',
  'Mid-week Prayer • Wednesday evening',
  'Ameshinda • 2026 Official Album'
];

// Confirm these times with church leadership before going live.
// `sw` = Swahili sub-label shown in italics under the English title.
export const sabbathSchedule = [
  { time: 'Friday · Sunset', title: 'Vespers', sw: 'Ibada ya Jioni', detail: 'Welcoming the Sabbath with praise and prayer.' },
  { time: 'Saturday · 9:00 AM', title: 'Sabbath School', sw: 'Shule ya Sabato', detail: 'Lesson study in small groups.' },
  { time: 'Saturday · 11:00 AM', title: 'Divine Service', sw: 'Ibada Kuu', detail: 'Main worship service and sermon.' },
  { time: 'Saturday · 3:30 PM', title: 'Adventist Youth (AY)', sw: 'Vijana wa Kiadventista', detail: 'Youth programs and fellowship.' }
];

// Right-to-left auto-sliding carousel of ministries, choir highlights and pillars.
export const highlightCards = [
  { kind: 'Pillar', title: 'Worship', sw: 'Ibada', text: 'Sabbath services that put Christ at the centre of campus life.' },
  { kind: 'Choir', title: 'Ameshinda', sw: 'Albamu 2026', text: 'Our 2026 official album — songs of victory recorded by students.' },
  { kind: 'Pillar', title: 'Fellowship', sw: 'Ushirika', text: 'A church family for every first-year, finalist and alumnus.' },
  { kind: 'Ministry', title: 'Hostel Bible Study', sw: 'Mafunzo ya Biblia', text: 'Small groups meeting in the hostels through the week.' },
  { kind: 'Pillar', title: 'Service', sw: 'Huduma', text: 'Welfare, visitation and outreach to students in need.' },
  { kind: 'Ministry', title: 'Campus Evangelism', sw: 'Uinjilisti', text: 'Sharing the blessed hope across TIA Mbeya and beyond.' },
  { kind: 'Choir', title: 'TUCASA Choir', sw: 'Kwaya', text: 'Rehearsals, Sabbath ministry and recording projects.' },
  { kind: 'Ministry', title: 'Mid-week Prayer', sw: 'Maombi', text: 'Wednesday evening prayer meeting for the whole fellowship.' }
];

// Badge on public announcements published within the last 48 hours.
export const latestUpdateLabel = 'LATEST UPDATE • TAARIFA MPYA';

// Swahili names for announcement categories (shown in the announcement modal).
export const categorySwahili = {
  'Sabbath Service': 'Ibada ya Sabato',
  Choir: 'Kwaya',
  Welfare: 'Ustawi wa Jamii',
  Evangelism: 'Uinjilisti',
  Fellowship: 'Ushirika',
  General: 'Taarifa za Jumla'
};

// Swahili sub-labels for the landing page's main headings.
export const swahiliLabels = {
  sabbathGlance: 'Muhtasari wa Sabato',
  announcements: 'Matangazo ya Kanisa',
  ministries: 'Kwaya na Huduma za Kanisa',
  sabbathGuidelines: 'Miongozo ya Ibada ya Sabato',
  fellowship: 'Habari za Ushirika wa Wanafunzi',
  welfare: 'Huduma za Ustawi',
  join: 'Jiunge na Familia ya TUCASA'
};

export const sabbathGuidelines = [
  'Arrive early and prepare your heart before service begins.',
  'Dress modestly and neatly, in keeping with the reverence of worship.',
  'Bring your Bible, hymnal and Sabbath School lesson quarterly.',
  'Silence phones and keep conversations reverent inside the sanctuary.'
];

export const fellowshipUpdates = [
  {
    title: 'Mid-week Prayer Meeting',
    detail: 'Join fellow students for prayer, testimonies and Bible study every Wednesday evening.'
  },
  {
    title: 'Hostel Bible Study Groups',
    detail: 'Small groups meet in residential areas around Mafiati, Iyunga and Sisimba.'
  },
  {
    title: 'Campus Evangelism',
    detail: 'Outreach and literature ministry to share the gospel on and around campus.'
  }
];

export const welfarePrograms = [
  {
    title: 'Student Support Fund',
    detail: 'Assistance for members facing hardship with fees, meals or emergencies.'
  },
  {
    title: 'Visitation Ministry',
    detail: 'Visiting sick and struggling students in hostels and hospitals.'
  },
  {
    title: 'New Student Welcome',
    detail: 'Helping first-years settle into campus life and find a church family.'
  }
];

// Official social channels — the ONLY platforms linked anywhere on the site.
// Full https:// URLs to the exact live channels (never a platform homepage).
// `platform` picks the icon (instagram | youtube).
export const socialChannels = [
  {
    group: 'TMC Choir',
    links: [
      { id: 'choir-instagram', platform: 'instagram', label: 'Instagram', handle: '@tucasa_tmc', url: 'https://www.instagram.com/tucasa_tmc/' },
      { id: 'choir-youtube', platform: 'youtube', label: 'YouTube', handle: '@tucasatiambeyachoir', url: 'https://www.youtube.com/@tucasatiambeyachoir' }
    ]
  },
  {
    group: 'TUCASA TIA Mbeya',
    links: [
      { id: 'tucasa-youtube', platform: 'youtube', label: 'YouTube', handle: '@Tucasa_tia', url: 'https://www.youtube.com/@Tucasa_tia' }
    ]
  }
];

export const choirChannels = socialChannels.find((g) => g.group === 'TMC Choir')?.links ?? [];

// Optional Shopify storefront (album & merchandise). Set VITE_SHOPIFY_STORE_URL in .env.local;
// the "Shop" buttons only appear when it is a valid https:// URL.
const rawStoreUrl = import.meta.env.VITE_SHOPIFY_STORE_URL?.trim() || '';
export const shopifyStoreUrl = /^https:\/\/\S+$/.test(rawStoreUrl) ? rawStoreUrl : '';

export const location = {
  campus: 'Tanzania Institute of Accountancy (TIA), Mbeya Campus',
  directions: [
    'From Mbeya city centre, follow the Old Airport / Zambia (TANZAM) highway.',
    'Turn off at Mafiati junction towards the TIA Mbeya campus.',
    'Ask for the TUCASA fellowship — members will direct you to the worship venue.'
  ],
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=Tanzania+Institute+of+Accountancy+Mbeya'
};
