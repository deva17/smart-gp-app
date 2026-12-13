import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonContent, IonIcon, IonToggle } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { megaphoneOutline, sendOutline, settingsOutline } from 'ionicons/icons';

import type { GpStoredRecord, NotificationData } from '../core/gp-store.service';
import { GpStoreService } from '../core/gp-store.service';
import { SupabaseService } from '../services/supabase.service';

interface NotificationPreferences {
  meetingReminders: boolean;
  taxReceipts: boolean;
  syncReports: boolean;
}

type NotificationRecord = GpStoredRecord & { collection: 'notifications'; data: NotificationData };

const DEFAULT_PREFERENCES: NotificationPreferences = {
  meetingReminders: true,
  taxReceipts: true,
  syncReports: true,
};

@Component({
  selector: 'app-push-notifications-page',
  standalone: true,
  templateUrl: './push-notifications.page.html',
  styleUrl: './push-notifications.page.scss',
  imports: [FormsModule, IonButton, IonContent, IonIcon, IonToggle],
})
export class PushNotificationsPage {
  private readonly document = inject(DOCUMENT);
  private readonly browserWindow = this.document.defaultView;
  private readonly store = inject(GpStoreService);
  private readonly supabase = inject(SupabaseService);

  private readonly records = signal<NotificationRecord[]>([]);
  readonly scope = this.store.scope;
  readonly preferences = signal<NotificationPreferences>({ ...DEFAULT_PREFERENCES });
  readonly history = computed(() =>
    [...this.records()].sort((left, right) => right.data.sentAt.localeCompare(left.data.sentAt)),
  );
  readonly title = signal('');
  readonly message = signal('');
  readonly statusMessage = signal('');
  readonly isSending = signal(false);
  readonly isSavingPreferences = signal(false);

  constructor() {
    addIcons({ megaphoneOutline, sendOutline, settingsOutline });
    effect(() => {
      const scope = this.store.scope();
      this.store.recordVersion();
      if (scope) {
        this.readPreferences(scope.gram_panchayat_id);
      }
      void this.loadHistory();
    });
  }

  async savePreferences(): Promise<void> {
    const scope = this.scope();
    if (!scope) {
      this.statusMessage.set('सूचना सेटिंग्जसाठी आधी ग्रामपंचायत scope निवडा.');
      return;
    }

    this.isSavingPreferences.set(true);
    this.statusMessage.set('');
    try {
      this.browserWindow?.localStorage.setItem(
        this.preferencesKey(scope.gram_panchayat_id),
        JSON.stringify(this.preferences()),
      );
      if (!this.store.isOnline()) {
        this.statusMessage.set('सेटिंग्ज या डिव्हाइसवर जतन झाल्या; सर्व्हरशी जोडल्यावर स्वयंचलित सूचना लागू होतील.');
        return;
      }

      const { error } = await this.supabase.client.functions.invoke('update-notification-preferences', {
        body: {
          gram_panchayat_id: scope.gram_panchayat_id,
          subdomain: scope.subdomain,
          preferences: this.preferences(),
        },
      });
      if (error) {
        throw new Error(`स्वयंचलित सूचना सेटिंग्ज लागू झाल्या नाहीत: ${error.message}`);
      }
      this.statusMessage.set('स्वयंचलित सूचना सेटिंग्ज जतन व लागू झाल्या.');
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'सूचना सेटिंग्ज जतन करता आल्या नाहीत.');
    } finally {
      this.isSavingPreferences.set(false);
    }
  }

  updatePreference(key: keyof NotificationPreferences, checked: boolean): void {
    this.preferences.update((current) => ({ ...current, [key]: checked }));
  }

  async sendNotification(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const scope = this.scope();
    if (!scope) {
      this.statusMessage.set('सूचना पाठवण्यापूर्वी ग्रामपंचायत scope निवडा.');
      return;
    }
    if (!this.title().trim() || !this.message().trim()) {
      this.statusMessage.set('सूचनेचे शीर्षक आणि मजकूर भरा.');
      return;
    }
    if (!this.store.isOnline()) {
      this.statusMessage.set('Push सूचना पाठवण्यासाठी इंटरनेट आवश्यक आहे.');
      return;
    }

    this.isSending.set(true);
    this.statusMessage.set('');
    let remoteSent = false;
    try {
      const sentAt = new Date().toISOString();
      const { error } = await this.supabase.client.functions.invoke('send-push-notification', {
        body: {
          gram_panchayat_id: scope.gram_panchayat_id,
          subdomain: scope.subdomain,
          title: this.title().trim(),
          message: this.message().trim(),
        },
      });
      if (error) {
        throw new Error(`सूचना पाठवता आली नाही: ${error.message}`);
      }
      remoteSent = true;

      const record = await this.store.addRecord({
        collection: 'notifications',
        data: {
          title: this.title().trim(),
          message: this.message().trim(),
          sentAt,
          deliveryStatus: 'sent',
        },
      });
      await this.store.markRecordSynced(record.client_tx_id);
      this.title.set('');
      this.message.set('');
      this.statusMessage.set('Push सूचना पाठवली आणि इतिहासात जतन केली.');
      await this.loadHistory();
    } catch (error) {
      this.statusMessage.set(
        remoteSent
          ? 'सूचना पाठवली; मात्र स्थानिक इतिहास जतन करता आला नाही.'
          : error instanceof Error
            ? error.message
            : 'सूचना पाठवता आली नाही.',
      );
    } finally {
      this.isSending.set(false);
    }
  }

  formatDate(date: string): string {
    return new Intl.DateTimeFormat('mr-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date));
  }

  private readPreferences(gramPanchayatId: string): void {
    try {
      const stored = this.browserWindow?.localStorage.getItem(this.preferencesKey(gramPanchayatId));
      if (!stored) {
        this.preferences.set({ ...DEFAULT_PREFERENCES });
        return;
      }
      const value: unknown = JSON.parse(stored);
      if (typeof value === 'object' && value !== null) {
        this.preferences.set({
          meetingReminders:
            'meetingReminders' in value && typeof value.meetingReminders === 'boolean'
              ? value.meetingReminders
              : DEFAULT_PREFERENCES.meetingReminders,
          taxReceipts:
            'taxReceipts' in value && typeof value.taxReceipts === 'boolean'
              ? value.taxReceipts
              : DEFAULT_PREFERENCES.taxReceipts,
          syncReports:
            'syncReports' in value && typeof value.syncReports === 'boolean'
              ? value.syncReports
              : DEFAULT_PREFERENCES.syncReports,
        });
      }
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'सूचना सेटिंग्ज वाचता आल्या नाहीत.');
    }
  }

  private preferencesKey(gramPanchayatId: string): string {
    return `smart-gp-notification-preferences:${gramPanchayatId}`;
  }

  private async loadHistory(): Promise<void> {
    try {
      const records = await this.store.listRecords('notifications');
      this.records.set(records.filter((record): record is NotificationRecord => record.collection === 'notifications'));
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'सूचना इतिहास वाचता आला नाही.');
    }
  }
}
