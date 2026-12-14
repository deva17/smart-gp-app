import { Injectable, inject } from '@angular/core';
import { AlertController } from '@ionic/angular';

import { AuthService } from './auth.service';
import { GpStoreService } from './gp-store.service';

@Injectable({ providedIn: 'root' })
export class LogoutFlowService {
  private readonly alerts = inject(AlertController);
  private readonly auth = inject(AuthService);
  private readonly store = inject(GpStoreService);

  async requestLogout(): Promise<void> {
    try {
      const count = await this.store.pendingSyncCount();
      if (count > 0) {
        await this.presentUnsyncedAlert(count);
        return;
      }

      await this.presentConfirmation();
    } catch (error) {
      await this.presentError('लॉगआउट करता आले नाही.', error);
    }
  }

  private async presentUnsyncedAlert(count: number): Promise<void> {
    const alert = await this.alerts.create({
      header: 'सिंक न झालेल्या नोंदी',
      message: `अजून ${count} नोंदी सिंक झालेल्या नाहीत. प्रथम सिंक करा किंवा तरीही लॉगआउट करा`,
      buttons: [
        { text: 'आता सिंक करा', role: 'sync' },
        { text: 'रद्द करा', role: 'cancel' },
        { text: 'तरीही लॉगआउट करा', role: 'force-logout', cssClass: 'alert-button-danger' },
      ],
    });

    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role === 'sync') {
      try {
        await this.store.syncNow();
      } catch (error) {
        await this.presentError('नोंदी सिंक करता आल्या नाहीत.', error);
        return;
      }
      await this.requestLogout();
    } else if (role === 'force-logout') {
      await this.completeLogout(true);
    }
  }

  private async presentConfirmation(): Promise<void> {
    const alert = await this.alerts.create({
      header: 'लॉगआउट',
      message: 'तुम्हाला खरोखर लॉगआउट करायचे आहे का?',
      buttons: [
        { text: 'रद्द करा', role: 'cancel' },
        { text: 'लॉगआउट', role: 'confirm-logout', cssClass: 'alert-button-danger' },
      ],
    });

    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role === 'confirm-logout') {
      await this.completeLogout(false);
    }
  }

  private async completeLogout(force: boolean): Promise<void> {
    try {
      const result = await this.auth.logout(force);
      if (result.hasUnsynced) {
        await this.presentUnsyncedAlert(result.count);
      }
    } catch (error) {
      await this.presentError('लॉगआउट करता आले नाही.', error);
    }
  }

  private async presentError(message: string, error: unknown): Promise<void> {
    const detail = error instanceof Error ? ` ${error.message}` : '';
    const alert = await this.alerts.create({
      header: 'त्रुटी',
      message: `${message}${detail}`,
      buttons: ['ठीक आहे'],
    });
    await alert.present();
  }
}
