import { Component } from '@angular/core';
import {
  IonContent,
  IonIcon,
  IonBadge,
  IonHeader,
  IonToolbar,
  IonTitle,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  personCircleOutline,
  notificationsOutline,
  megaphoneOutline,
  homeOutline,
  documentTextOutline,
  peopleOutline,
  newspaperOutline,
  chatbubbleEllipsesOutline,
  callOutline,
  gridOutline,
  settingsOutline,
  arrowForwardOutline,
  locationOutline,
  calendarOutline,
  walletOutline,
  searchOutline,
  pulseOutline,
  timeOutline,
} from 'ionicons/icons';

interface DashboardItem {
  title: string;
  icon: string;
  tone: 'blue' | 'green' | 'orange' | 'purple' | 'red' | 'teal';
}

@Component({
  selector: 'app-citizen-dashboard',
  standalone: true,
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [IonContent, IonIcon, IonBadge, IonHeader, IonToolbar, IonTitle],
})
export class CitizenDashboardPage {
  dashboardItems: DashboardItem[] = [
    { title: 'Profile', icon: 'person-circle-outline', tone: 'blue' },
    { title: 'Certificates', icon: 'document-text-outline', tone: 'green' },
    { title: 'Grievances', icon: 'megaphone-outline', tone: 'orange' },
    { title: 'Government Schemes', icon: 'people-outline', tone: 'purple' },
    { title: 'Announcements', icon: 'newspaper-outline', tone: 'red' },
    { title: 'Public Programs', icon: 'calendar-outline', tone: 'teal' },
    { title: 'Village Details', icon: 'location-outline', tone: 'blue' },
    { title: 'Emergency', icon: 'call-outline', tone: 'red' },
  ];

  quickActions: DashboardItem[] = [
    { title: 'Submit Grievance', icon: 'chatbubble-ellipses-outline', tone: 'orange' },
    { title: 'Search Schemes', icon: 'search-outline', tone: 'purple' },
    { title: 'View Certificates', icon: 'document-text-outline', tone: 'green' },
    { title: 'Public Programs', icon: 'calendar-outline', tone: 'teal' },
  ];

  constructor() {
    addIcons({
      personCircleOutline,
      notificationsOutline,
      megaphoneOutline,
      homeOutline,
      documentTextOutline,
      peopleOutline,
      newspaperOutline,
      chatbubbleEllipsesOutline,
      callOutline,
      gridOutline,
      settingsOutline,
      arrowForwardOutline,
      locationOutline,
      calendarOutline,
      walletOutline,
      searchOutline,
      pulseOutline,
      timeOutline,
    });
  }
}
