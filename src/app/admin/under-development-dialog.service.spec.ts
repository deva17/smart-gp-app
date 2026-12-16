import { TestBed } from '@angular/core/testing';
import { AlertController } from '@ionic/angular';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UnderDevelopmentDialogService } from './under-development-dialog.service';

describe('UnderDevelopmentDialogService', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('presents the development notice and returns whether the website action was chosen', async () => {
    const alert = {
      present: vi.fn().mockResolvedValue(undefined),
      onDidDismiss: vi.fn().mockResolvedValue({ role: 'confirm' }),
    };
    const create = vi.fn().mockResolvedValue(alert);
    TestBed.configureTestingModule({
      providers: [{ provide: AlertController, useValue: { create } }],
    });

    const service = TestBed.inject(UnderDevelopmentDialogService);
    await expect(service.show('डॅशबोर्ड')).resolves.toBe(true);

    expect(create).toHaveBeenCalledWith({
      header: 'विभाग विकासाधीन आहे (Under Development)',
      message:
        "'डॅशबोर्ड' हा विभाग सध्या विकासाधीन आहे आणि लवकरच उपलब्ध होईल. कृपया सध्या 'वेबसाइट व्यवस्थापन' मधून ग्रामपंचायतीची माहिती व बॅनर अद्ययावत करा.",
      buttons: [
        { text: 'ठीक आहे', role: 'cancel' },
        { text: 'वेबसाइट व्यवस्थापनावर जा', role: 'confirm' },
      ],
    });
    expect(alert.present).toHaveBeenCalledOnce();
  });
});
