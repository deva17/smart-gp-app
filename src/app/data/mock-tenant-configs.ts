import type { TenantSiteConfig } from '../models/tenant-site-config';

export const MOCK_TENANT_CONFIGS: TenantSiteConfig[] = [
  {
    slug: 'ghatboriko',
    name: 'Ghatboriko Gram Panchayat',
    subtitle: 'Citizen Dashboard',
    villageName: 'Ghatboriko',
    welcomeTitle: 'Welcome to Ghatboriko',
    welcomeMessage: 'Access your village services and updates in one place.',
    announcement: {
      label: 'Latest Announcement',
      title: 'Gram Sabha meeting scheduled for Sunday',
    },
    summaryCards: [
      { label: 'Active Notices', value: '12', icon: 'megaphone-outline', tone: 'blue' },
      {
        label: 'Open Grievances',
        value: '3',
        icon: 'chatbubble-ellipses-outline',
        tone: 'orange',
      },
      {
        label: 'Certificates',
        value: '5',
        icon: 'document-text-outline',
        tone: 'green',
      },
      {
        label: 'Available Schemes',
        value: '8',
        icon: 'people-outline',
        tone: 'purple',
      },
    ],
    sections: [
      {
        id: 'village-services',
        type: 'services',
        eyebrow: 'Main Menu',
        title: 'Village Services',
        enabled: true,
        items: [
          { title: 'Profile', icon: 'person-circle-outline', tone: 'blue' },
          { title: 'Certificates', icon: 'document-text-outline', tone: 'green' },
          { title: 'Grievances', icon: 'megaphone-outline', tone: 'orange' },
          { title: 'Government Schemes', icon: 'people-outline', tone: 'purple' },
          { title: 'Announcements', icon: 'newspaper-outline', tone: 'red' },
          { title: 'Public Programs', icon: 'calendar-outline', tone: 'teal' },
          { title: 'Village Details', icon: 'location-outline', tone: 'blue' },
          { title: 'Emergency', icon: 'call-outline', tone: 'red' },
        ],
      },
      {
        id: 'quick-actions',
        type: 'quick-actions',
        eyebrow: 'Shortcuts',
        title: 'Quick Actions',
        enabled: true,
        items: [
          { title: 'Submit Grievance', icon: 'chatbubble-ellipses-outline', tone: 'orange' },
          { title: 'Search Schemes', icon: 'search-outline', tone: 'purple' },
          { title: 'View Certificates', icon: 'document-text-outline', tone: 'green' },
          { title: 'Public Programs', icon: 'calendar-outline', tone: 'teal' },
        ],
      },
    ],
  },
  {
    slug: 'baudhnagar',
    name: 'Baudhnagar Gram Panchayat',
    subtitle: 'Citizen Dashboard',
    villageName: 'Baudhnagar',
    welcomeTitle: 'Welcome to Baudhnagar',
    welcomeMessage: 'Find local services, notices and community updates.',
    announcement: {
      label: 'Village Update',
      title: 'Water supply maintenance is planned for Monday',
    },
    summaryCards: [
      { label: 'Active Notices', value: '6', icon: 'megaphone-outline', tone: 'blue' },
      {
        label: 'Open Grievances',
        value: '2',
        icon: 'chatbubble-ellipses-outline',
        tone: 'orange',
      },
      {
        label: 'Certificates',
        value: '9',
        icon: 'document-text-outline',
        tone: 'green',
      },
      {
        label: 'Available Schemes',
        value: '5',
        icon: 'people-outline',
        tone: 'purple',
      },
    ],
    sections: [
      {
        id: 'village-services',
        type: 'services',
        eyebrow: 'Services',
        title: 'Baudhnagar Services',
        enabled: true,
        items: [
          { title: 'Certificates', icon: 'document-text-outline', tone: 'green' },
          { title: 'Village Details', icon: 'location-outline', tone: 'blue' },
          { title: 'Government Schemes', icon: 'people-outline', tone: 'purple' },
          { title: 'Emergency Contacts', icon: 'call-outline', tone: 'red' },
        ],
      },
      {
        id: 'community-updates',
        type: 'quick-actions',
        eyebrow: 'Stay Connected',
        title: 'Community Updates',
        enabled: true,
        items: [
          { title: 'Read Notices', icon: 'newspaper-outline', tone: 'red' },
          { title: 'Public Programs', icon: 'calendar-outline', tone: 'teal' },
          { title: 'Submit Grievance', icon: 'chatbubble-ellipses-outline', tone: 'orange' },
        ],
      },
    ],
  },
];
