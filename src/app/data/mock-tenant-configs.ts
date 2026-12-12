import type { LocalizedText } from '../models/language';
import type { TenantSiteConfig } from '../models/tenant-site-config';

const localized = (mr: string, hi: string, en: string): LocalizedText => ({ mr, hi, en });

const villageStatistics = () => ({
  enabled: true,
  title: localized('ग्रामपंचायत एका नजरेत', 'ग्राम पंचायत एक नज़र में', 'Village at a glance'),
  source: 'DEMO DATA — replace with official figures',
  cards: [
    {
      id: 'population',
      label: localized('एकूण लोकसंख्या', 'कुल जनसंख्या', 'Total population'),
      value: '2,450',
      imageUrl: '',
      icon: 'people-outline',
    },
    {
      id: 'households',
      label: localized('एकूण कुटुंबे', 'कुल परिवार', 'Total households'),
      value: '625',
      imageUrl: '',
      icon: 'home-outline',
    },
    {
      id: 'villages',
      label: localized('एकूण गावे / वाड्या', 'कुल गाँव / बस्तियाँ', 'Villages / hamlets'),
      value: '3',
      imageUrl: '',
      icon: 'location-outline',
    },
    {
      id: 'wards',
      label: localized('एकूण वार्ड', 'कुल वार्ड', 'Total wards'),
      value: '8',
      imageUrl: '',
      icon: 'grid-outline',
    },
  ],
});

const citizenPortalContent = () => ({
  certificateServices: [
    {
      id: 'birth-certificate',
      title: 'जन्म दाखला',
      icon: 'document-text-outline',
      timeline: '७ कार्यदिवस',
      fee: '₹ २०',
      documents: ['रुग्णालयाचा जन्म अहवाल', 'पालकांचे ओळखपत्र', 'रहिवासी पुरावा'],
      portalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    },
    {
      id: 'death-certificate',
      title: 'मृत्यू दाखला',
      icon: 'heart-outline',
      timeline: '७ कार्यदिवस',
      fee: '₹ २०',
      documents: ['रुग्णालयाचा मृत्यू अहवाल', 'मृत व्यक्तीचे ओळखपत्र', 'अर्जदाराचे ओळखपत्र'],
      portalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    },
    {
      id: 'marriage-registration',
      title: 'विवाह नोंदणी दाखला',
      icon: 'ribbon-outline',
      timeline: '७ कार्यदिवस',
      fee: '₹ २०',
      documents: ['वधू-वरांचे वयाचा पुरावा', 'वधू-वरांचे ओळखपत्र', 'विवाहाचा फोटो किंवा निमंत्रणपत्रिका'],
      portalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    },
    {
      id: 'no-marriage-record',
      title: 'विवाह नोंद नसल्याचा दाखला',
      icon: 'document-text-outline',
      timeline: '७ कार्यदिवस',
      fee: '₹ २०',
      documents: ['अर्जदाराचे ओळखपत्र', 'रहिवासी पुरावा', 'स्वयंघोषणापत्र'],
      portalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    },
    {
      id: 'residence-certificate',
      title: 'रहिवासी दाखला',
      icon: 'person-outline',
      timeline: '७ कार्यदिवस',
      fee: '₹ २०',
      documents: ['आधार कार्ड', 'रेशन कार्ड किंवा वीजबिल', 'पासपोर्ट आकाराचा फोटो'],
      portalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    },
    {
      id: 'income-certificate',
      title: 'उत्पन्नाचा दाखला',
      icon: 'cash-outline',
      timeline: '७ कार्यदिवस',
      fee: '₹ २०',
      documents: ['आधार कार्ड', 'रेशन कार्ड', 'उत्पन्नाचा पुरावा किंवा स्वयंघोषणापत्र'],
      portalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    },
    {
      id: 'property-extract',
      title: 'नमुना ८ अ उतारा',
      icon: 'card-outline',
      timeline: '७ कार्यदिवस',
      fee: '₹ २०',
      documents: ['मालमत्ता क्रमांक', 'मालकाचे ओळखपत्र', 'मागील कर पावती'],
      portalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    },
    {
      id: 'no-objection-certificate',
      title: 'ना हरकत प्रमाणपत्र',
      icon: 'shield-checkmark-outline',
      timeline: '७ कार्यदिवस',
      fee: '₹ २०',
      documents: ['कारण नमूद केलेला अर्ज', 'मालमत्तेचा पुरावा', 'मालकाचे ओळखपत्र'],
      portalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    },
    {
      id: 'bpl-certificate',
      title: 'दारिद्र्यरेषेखालील (BPL) दाखला',
      icon: 'alert-circle-outline',
      timeline: '७ कार्यदिवस',
      fee: '₹ २०',
      documents: ['रेशन कार्ड', 'आधार कार्ड', 'उत्पन्नाचा किंवा BPL यादीतील नोंदीचा पुरावा'],
      portalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    },
    {
      id: 'life-certificate',
      title: 'हयातीचा दाखला',
      icon: 'checkmark-circle-outline',
      timeline: '७ कार्यदिवस',
      fee: '₹ २०',
      documents: ['आधार कार्ड', 'लाभार्थी किंवा पेन्शन ओळखपत्र', 'अर्जदाराचा अलीकडील फोटो'],
      portalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    },
  ],
  administrativeOfficials: [
    {
      id: 'chief-executive-officer',
      name: 'अधिकारी नाव —',
      role: 'मुख्य कार्यकारी अधिकारी (नमुना पद)',
      photoUrl: 'assets/placeholders/senior-1.jpg',
      phone: '',
    },
    {
      id: 'additional-chief-executive-officer',
      name: 'अधिकारी नाव —',
      role: 'अतिरिक्त मुख्य कार्यकारी अधिकारी (नमुना पद)',
      photoUrl: 'assets/placeholders/senior-2.jpg',
      phone: '',
    },
    {
      id: 'deputy-chief-executive-officer',
      name: 'अधिकारी नाव —',
      role: 'उपमुख्य कार्यकारी अधिकारी (नमुना पद)',
      photoUrl: 'assets/placeholders/senior-3.jpg',
      phone: '',
    },
    {
      id: 'block-development-officer',
      name: 'अधिकारी नाव —',
      role: 'गट विकास अधिकारी (नमुना पद)',
      photoUrl: 'assets/placeholders/senior-4.jpg',
      phone: '',
    },
  ],
  panchayatOfficials: [
    { id: 'sarpanch', name: '—', role: 'सरपंच', photoUrl: '', phone: '' },
    { id: 'deputy-sarpanch', name: '—', role: 'उपसरपंच', photoUrl: '', phone: '' },
    { id: 'gram-sevak', name: '—', role: 'ग्रामपंचायत अधिकारी', photoUrl: '', phone: '' },
  ],
  staff: [
    {
      id: 'attendant',
      name: 'कर्मचारी नाव —',
      role: 'परिचर',
      photoUrl: 'assets/placeholders/staff-1.jpg',
      phone: '',
    },
    {
      id: 'water-supply-worker',
      name: 'कर्मचारी नाव —',
      role: 'पाणीपुरवठा कर्मचारी',
      photoUrl: 'assets/placeholders/staff-2.jpg',
      phone: '',
    },
    {
      id: 'computer-operator',
      name: 'कर्मचारी नाव —',
      role: 'संगणक परिचालक',
      photoUrl: 'assets/placeholders/staff-3.jpg',
      phone: '',
    },
    {
      id: 'employment-assistant',
      name: 'कर्मचारी नाव —',
      role: 'ग्राम रोजगार सेवक',
      photoUrl: 'assets/placeholders/staff-4.jpg',
      phone: '',
    },
  ],
});

export const MOCK_TENANT_CONFIGS: TenantSiteConfig[] = [
  {
    slug: 'ghatboriko',
    name: localized('घाटबोरी कोहळी ग्रामपंचायत', 'घाटबोरी कोहळी ग्राम पंचायत', 'Ghatboriko Gram Panchayat'),
    subtitle: localized('नागरिक डॅशबोर्ड', 'नागरिक डैशबोर्ड', 'Citizen Dashboard'),
    villageName: localized('घाटबोरी कोहळी', 'घाटबोरी कोहळी', 'Ghatboriko'),
    panchayatSamiti: localized('', '', ''),
    district: localized('', '', ''),
    state: localized('', '', ''),
    welcomeTitle: localized('घाटबोरी कोहळीमध्ये स्वागत आहे', 'घाटबोरी कोहळी में आपका स्वागत है', 'Welcome to Ghatboriko'),
    welcomeMessage: localized(
      'गावातील सेवा आणि ताज्या घडामोडी एकाच ठिकाणी पाहा.',
      'गाँव की सेवाएँ और ताज़ा अपडेट एक ही जगह देखें।',
      'Access your village services and updates in one place.',
    ),
    banner: {
      enabled: true,
      slides: [
        {
          imageUrl: '',
          title: localized(
            'आपल्या गावाच्या प्रगतीसाठी एकत्र',
            'अपने गाँव की प्रगति के लिए साथ आएँ',
            'Building a better village together',
          ),
          message: localized(
            'ग्रामपंचायतीच्या सेवा, उपक्रम आणि ताज्या बातम्या येथे पाहा.',
            'ग्राम पंचायत की सेवाएँ, पहल और ताज़ा खबरें यहाँ देखें।',
            'Explore Panchayat services, community initiatives and the latest updates.',
          ),
        },
        {
          imageUrl: '',
          title: localized('ग्रामसभेत सहभागी व्हा', 'ग्राम सभा में भाग लें', 'Be part of the Gram Sabha'),
          message: localized(
            'आपला सहभाग गावाच्या विकासाला नवी दिशा देतो.',
            'आपकी भागीदारी गाँव के विकास को नई दिशा देती है।',
            'Your participation helps shape the future of our village.',
          ),
        },
        {
          imageUrl: '',
          title: localized(
            'ग्रामपंचायतीच्या सेवा आता ऑनलाइन',
            'ग्राम पंचायत की सेवाएँ अब ऑनलाइन',
            'Panchayat services, now online',
          ),
          message: localized(
            'महत्त्वाची माहिती आणि सेवा आपल्या मोबाईलवर मिळवा.',
            'ज़रूरी जानकारी और सेवाएँ अपने मोबाइल पर पाएँ।',
            'Find essential information and services right from your phone.',
          ),
        },
      ],
    },
    statistics: villageStatistics(),
    citizenPortal: citizenPortalContent(),
    announcement: {
      label: localized('नवीनतम घोषणा', 'ताज़ा घोषणा', 'Latest Announcement'),
      title: localized(
        'रविवारी ग्रामसभेची बैठक आयोजित केली आहे',
        'रविवार को ग्राम सभा की बैठक आयोजित की गई है',
        'Gram Sabha meeting scheduled for Sunday',
      ),
    },
    summaryCards: [
      {
        label: localized('सक्रिय सूचना', 'सक्रिय सूचनाएँ', 'Active Notices'),
        value: '12',
        icon: 'megaphone-outline',
        tone: 'blue',
      },
      {
        label: localized('प्रलंबित तक्रारी', 'लंबित शिकायतें', 'Open Grievances'),
        value: '3',
        icon: 'chatbubble-ellipses-outline',
        tone: 'orange',
      },
      {
        label: localized('प्रमाणपत्रे', 'प्रमाणपत्र', 'Certificates'),
        value: '5',
        icon: 'document-text-outline',
        tone: 'green',
      },
      {
        label: localized('उपलब्ध योजना', 'उपलब्ध योजनाएँ', 'Available Schemes'),
        value: '8',
        icon: 'people-outline',
        tone: 'purple',
      },
    ],
    sections: [
      {
        id: 'village-services',
        type: 'services',
        eyebrow: localized('मुख्य मेनू', 'मुख्य मेनू', 'Main Menu'),
        title: localized('गावातील सेवा', 'गाँव की सेवाएँ', 'Village Services'),
        enabled: true,
        items: [
          {
            title: localized('प्रोफाइल', 'प्रोफ़ाइल', 'Profile'),
            icon: 'person-circle-outline',
            tone: 'blue',
          },
          {
            title: localized('प्रमाणपत्रे', 'प्रमाणपत्र', 'Certificates'),
            icon: 'document-text-outline',
            tone: 'green',
          },
          {
            title: localized('तक्रारी', 'शिकायतें', 'Grievances'),
            icon: 'megaphone-outline',
            tone: 'orange',
          },
          {
            title: localized('शासकीय योजना', 'सरकारी योजनाएँ', 'Government Schemes'),
            icon: 'people-outline',
            tone: 'purple',
          },
          {
            title: localized('घोषणा', 'घोषणाएँ', 'Announcements'),
            icon: 'newspaper-outline',
            tone: 'red',
          },
          {
            title: localized('सार्वजनिक कार्यक्रम', 'सार्वजनिक कार्यक्रम', 'Public Programs'),
            icon: 'calendar-outline',
            tone: 'teal',
          },
          {
            title: localized('गावाची माहिती', 'गाँव की जानकारी', 'Village Details'),
            icon: 'location-outline',
            tone: 'blue',
          },
          {
            title: localized('आपत्कालीन सेवा', 'आपातकालीन सेवा', 'Emergency'),
            icon: 'call-outline',
            tone: 'red',
          },
        ],
      },
      {
        id: 'quick-actions',
        type: 'quick-actions',
        eyebrow: localized('थेट सेवा', 'त्वरित विकल्प', 'Shortcuts'),
        title: localized('जलद कृती', 'त्वरित कार्रवाइयाँ', 'Quick Actions'),
        enabled: true,
        items: [
          {
            title: localized('तक्रार नोंदवा', 'शिकायत दर्ज करें', 'Submit Grievance'),
            icon: 'chatbubble-ellipses-outline',
            tone: 'orange',
          },
          {
            title: localized('योजना शोधा', 'योजनाएँ खोजें', 'Search Schemes'),
            icon: 'search-outline',
            tone: 'purple',
          },
          {
            title: localized('प्रमाणपत्रे पहा', 'प्रमाणपत्र देखें', 'View Certificates'),
            icon: 'document-text-outline',
            tone: 'green',
          },
          {
            title: localized('कार्यक्रम पहा', 'कार्यक्रम देखें', 'Public Programs'),
            icon: 'calendar-outline',
            tone: 'teal',
          },
        ],
      },
    ],
  },
  {
    slug: 'baudhnagar',
    name: localized('बौद्धनगर ग्रामपंचायत', 'बौद्धनगर ग्राम पंचायत', 'Baudhnagar Gram Panchayat'),
    subtitle: localized('नागरिक डॅशबोर्ड', 'नागरिक डैशबोर्ड', 'Citizen Dashboard'),
    villageName: localized('बौद्धनगर', 'बौद्धनगर', 'Baudhnagar'),
    panchayatSamiti: localized('', '', ''),
    district: localized('', '', ''),
    state: localized('', '', ''),
    welcomeTitle: localized('बौद्धनगरमध्ये स्वागत आहे', 'बौद्धनगर में आपका स्वागत है', 'Welcome to Baudhnagar'),
    welcomeMessage: localized(
      'स्थानिक सेवा, सूचना आणि सामुदायिक घडामोडी जाणून घ्या.',
      'स्थानीय सेवाएँ, सूचनाएँ और सामुदायिक अपडेट जानें।',
      'Find local services, notices and community updates.',
    ),
    banner: {
      enabled: true,
      slides: [
        {
          imageUrl: '',
          title: localized(
            'एकत्रितपणे घडवूया समृद्ध गाव',
            'मिलकर बनाएँ एक खुशहाल गाँव',
            'Together, let us shape a thriving village',
          ),
          message: localized(
            'गावाच्या विकासासाठी आवश्यक माहिती आणि सेवा एका ठिकाणी.',
            'गाँव के विकास की जानकारी और सेवाएँ एक ही जगह।',
            'Find the information and services that support our village.',
          ),
        },
        {
          imageUrl: '',
          title: localized('ग्रामसभेत सहभागी व्हा', 'ग्राम सभा में भाग लें', 'Be part of the Gram Sabha'),
          message: localized(
            'आपले प्रश्न मांडा आणि गावाच्या प्रगतीत योगदान द्या.',
            'अपने सुझाव दें और गाँव की प्रगति में योगदान करें।',
            'Share your views and help move the village forward.',
          ),
        },
      ],
    },
    statistics: villageStatistics(),
    citizenPortal: citizenPortalContent(),
    announcement: {
      label: localized('गावाची सूचना', 'गाँव की सूचना', 'Village Update'),
      title: localized(
        'सोमवारी पाणीपुरवठा देखभालीचे नियोजन आहे',
        'सोमवार को जल आपूर्ति रखरखाव की योजना है',
        'Water supply maintenance is planned for Monday',
      ),
    },
    summaryCards: [
      {
        label: localized('सक्रिय सूचना', 'सक्रिय सूचनाएँ', 'Active Notices'),
        value: '6',
        icon: 'megaphone-outline',
        tone: 'blue',
      },
      {
        label: localized('प्रलंबित तक्रारी', 'लंबित शिकायतें', 'Open Grievances'),
        value: '2',
        icon: 'chatbubble-ellipses-outline',
        tone: 'orange',
      },
      {
        label: localized('प्रमाणपत्रे', 'प्रमाणपत्र', 'Certificates'),
        value: '9',
        icon: 'document-text-outline',
        tone: 'green',
      },
      {
        label: localized('उपलब्ध योजना', 'उपलब्ध योजनाएँ', 'Available Schemes'),
        value: '5',
        icon: 'people-outline',
        tone: 'purple',
      },
    ],
    sections: [
      {
        id: 'village-services',
        type: 'services',
        eyebrow: localized('सेवा', 'सेवाएँ', 'Services'),
        title: localized('बौद्धनगर सेवा', 'बौद्धनगर सेवाएँ', 'Baudhnagar Services'),
        enabled: true,
        items: [
          {
            title: localized('प्रमाणपत्रे', 'प्रमाणपत्र', 'Certificates'),
            icon: 'document-text-outline',
            tone: 'green',
          },
          {
            title: localized('गावाची माहिती', 'गाँव की जानकारी', 'Village Details'),
            icon: 'location-outline',
            tone: 'blue',
          },
          {
            title: localized('शासकीय योजना', 'सरकारी योजनाएँ', 'Government Schemes'),
            icon: 'people-outline',
            tone: 'purple',
          },
          {
            title: localized('आपत्कालीन संपर्क', 'आपातकालीन संपर्क', 'Emergency Contacts'),
            icon: 'call-outline',
            tone: 'red',
          },
        ],
      },
      {
        id: 'community-updates',
        type: 'quick-actions',
        eyebrow: localized('जोडलेले राहा', 'जुड़े रहें', 'Stay Connected'),
        title: localized('सामुदायिक घडामोडी', 'सामुदायिक अपडेट', 'Community Updates'),
        enabled: true,
        items: [
          {
            title: localized('सूचना वाचा', 'सूचनाएँ पढ़ें', 'Read Notices'),
            icon: 'newspaper-outline',
            tone: 'red',
          },
          {
            title: localized('सार्वजनिक कार्यक्रम', 'सार्वजनिक कार्यक्रम', 'Public Programs'),
            icon: 'calendar-outline',
            tone: 'teal',
          },
          {
            title: localized('तक्रार नोंदवा', 'शिकायत दर्ज करें', 'Submit Grievance'),
            icon: 'chatbubble-ellipses-outline',
            tone: 'orange',
          },
        ],
      },
    ],
  },
];
