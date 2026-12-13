import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addCircleOutline,
  arrowForwardOutline,
  calendarOutline,
  cashOutline,
  documentTextOutline,
  folderOpenOutline,
  peopleOutline,
  receiptOutline,
  sparklesOutline,
} from 'ionicons/icons';

interface MetricCard {
  label: string;
  value: string;
  hint: string;
  icon: string;
  tone: 'blue' | 'green' | 'rose' | 'amber';
}

interface QuickAction {
  label: string;
  path: string;
  icon: string;
}

@Component({
  selector: 'app-admin-section',
  standalone: true,
  templateUrl: './admin-section.page.html',
  styleUrl: './admin-section.page.scss',
  imports: [RouterLink, IonButton, IonContent, IonIcon],
})
export class AdminSectionPage {
  readonly pageTitle = input('डॅशबोर्ड');
  readonly isDashboard = input(false);

  readonly pageDescription = computed(() =>
    this.isDashboard()
      ? 'आजच्या ग्रामपंचायत कामकाजाचा आढावा आणि प्रलंबित नोंदी.'
      : `${this.pageTitle()} विभागातील नोंदी आणि कामकाज येथे व्यवस्थापित करा.`,
  );

  readonly metrics: MetricCard[] = [
    { label: 'आजची जमा', value: '—', hint: 'नोंद उपलब्ध नाही', icon: 'cash-outline', tone: 'green' },
    { label: 'आजचा खर्च', value: '—', hint: 'नोंद उपलब्ध नाही', icon: 'receipt-outline', tone: 'rose' },
    { label: 'नमुना ८ कर', value: '—', hint: 'नोंद उपलब्ध नाही', icon: 'document-text-outline', tone: 'blue' },
    { label: 'प्रलंबित कामे', value: '—', hint: 'नोंद उपलब्ध नाही', icon: 'calendar-outline', tone: 'amber' },
  ];

  readonly quickActions: QuickAction[] = [
    { label: 'जमा-खर्च नोंदवा', path: '/admin/cashbook', icon: 'cash-outline' },
    { label: 'नमुना ८ कर भरा', path: '/admin/namuna-8', icon: 'receipt-outline' },
    { label: 'वेळापत्रक पहा', path: '/admin/schedule', icon: 'calendar-outline' },
    { label: 'AI ठराव तयार करा', path: '/admin/resolutions', icon: 'sparkles-outline' },
  ];

  constructor() {
    addIcons({
      addCircleOutline,
      arrowForwardOutline,
      calendarOutline,
      cashOutline,
      documentTextOutline,
      folderOpenOutline,
      peopleOutline,
      receiptOutline,
      sparklesOutline,
    });
  }
}
