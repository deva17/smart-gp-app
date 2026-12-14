import { TestBed } from '@angular/core/testing';
import { AlertController } from '@ionic/angular';

import { AuthService } from './auth.service';
import { GpStoreService } from './gp-store.service';
import { LogoutFlowService } from './logout-flow.service';

describe('LogoutFlowService', () => {
  let service: LogoutFlowService;
  let pendingSyncCount: ReturnType<typeof vi.fn>;
  let syncNow: ReturnType<typeof vi.fn>;
  let logout: ReturnType<typeof vi.fn>;
  let createAlert: ReturnType<typeof vi.fn>;
  let alert: { present: ReturnType<typeof vi.fn>; onDidDismiss: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    pendingSyncCount = vi.fn().mockResolvedValue(0);
    syncNow = vi.fn().mockResolvedValue(undefined);
    logout = vi.fn().mockResolvedValue({ hasUnsynced: false, count: 0 });
    alert = {
      present: vi.fn().mockResolvedValue(undefined),
      onDidDismiss: vi.fn().mockResolvedValue({ role: 'cancel' }),
    };
    createAlert = vi.fn().mockResolvedValue(alert);

    TestBed.configureTestingModule({
      providers: [
        LogoutFlowService,
        { provide: AlertController, useValue: { create: createAlert } },
        { provide: AuthService, useValue: { logout } },
        { provide: GpStoreService, useValue: { pendingSyncCount, syncNow } },
      ],
    });

    service = TestBed.inject(LogoutFlowService);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('asks for confirmation before logging out when there are no pending records', async () => {
    await service.requestLogout();

    expect(createAlert).toHaveBeenCalledWith(expect.objectContaining({ message: 'तुम्हाला खरोखर लॉगआउट करायचे आहे का?' }));
    expect(logout).not.toHaveBeenCalled();
  });

  it('offers sync, cancel, and forced logout when pending records exist', async () => {
    pendingSyncCount.mockResolvedValue(2);
    alert.onDidDismiss.mockResolvedValue({ role: 'force-logout' });

    await service.requestLogout();

    const options = createAlert.mock.calls[0][0] as {
      message: string;
      buttons: { text: string; role?: string }[];
    };
    expect(options.message).toBe('अजून 2 नोंदी सिंक झालेल्या नाहीत. प्रथम सिंक करा किंवा तरीही लॉगआउट करा');
    expect(options.buttons.map((button) => button.text)).toEqual(['आता सिंक करा', 'रद्द करा', 'तरीही लॉगआउट करा']);
    expect(logout).toHaveBeenCalledWith(true);
  });

  it('syncs pending records before returning to the clean logout confirmation', async () => {
    pendingSyncCount.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    alert.onDidDismiss.mockResolvedValueOnce({ role: 'sync' }).mockResolvedValueOnce({ role: 'cancel' });

    await service.requestLogout();

    expect(syncNow).toHaveBeenCalledOnce();
    expect(createAlert).toHaveBeenCalledTimes(2);
    expect(logout).not.toHaveBeenCalled();
  });
});
