import { Injectable, inject } from '@angular/core';
import { AlertController } from '@ionic/angular';

@Injectable({ providedIn: 'root' })
export class UnderDevelopmentDialogService {
  private readonly alertController = inject(AlertController);

  async show(sectionName: string): Promise<boolean> {
    const alert = await this.alertController.create({
      header: 'विभाग विकासाधीन आहे (Under Development)',
      message: `'${sectionName}' हा विभाग सध्या विकासाधीन आहे आणि लवकरच उपलब्ध होईल. कृपया सध्या 'वेबसाइट व्यवस्थापन' मधून ग्रामपंचायतीची माहिती व बॅनर अद्ययावत करा.`,
      buttons: [
        { text: 'ठीक आहे', role: 'cancel' },
        { text: 'वेबसाइट व्यवस्थापनावर जा', role: 'confirm' },
      ],
    });

    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'confirm';
  }
}
