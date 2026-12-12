import type { LocalizedText } from '../models/language';
import type { TenantSiteConfig } from '../models/tenant-site-config';

const localized = (mr: string, hi: string, en: string): LocalizedText => ({ mr, hi, en });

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
