import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SupabaseService } from '../services/supabase.service';

import { ResetPasswordPage } from './reset-password.page';

describe('ResetPasswordPage', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('updates the password and keeps a copyable summary in page state', async () => {
    const getSession = vi.fn().mockResolvedValue({ data: { session: { user: { id: 'user-1' } } }, error: null });
    const updateUser = vi.fn().mockResolvedValue({ error: null });
    const page = createPage({ getSession, updateUser });
    page.ngOnInit();
    await vi.waitFor(() => expect(page.hasRecoverySession()).toBe(true));
    page.newPassword = 'secure-pass-123';
    page.confirmPassword = 'secure-pass-123';

    await page.updatePassword(new SubmitEvent('submit'));

    expect(updateUser).toHaveBeenCalledWith({ password: 'secure-pass-123' });
    expect(page.newPassword).toBe('');
    expect(page.confirmPassword).toBe('');
    expect(page.successMessage()).toBe('पासवर्ड यशस्वीपणे बदलला.');
    expect(page.recentlySetPassword()).toBe('secure-pass-123');
  });

  it('rejects short or mismatched passwords before calling Supabase', async () => {
    const getSession = vi.fn().mockResolvedValue({ data: { session: { user: { id: 'user-1' } } }, error: null });
    const updateUser = vi.fn().mockResolvedValue({ error: null });
    const page = createPage({ getSession, updateUser });
    page.ngOnInit();
    await vi.waitFor(() => expect(page.hasRecoverySession()).toBe(true));
    page.newPassword = 'short';
    page.confirmPassword = 'short';

    await page.updatePassword(new SubmitEvent('submit'));

    expect(updateUser).not.toHaveBeenCalled();
    expect(page.errorMessage()).toBe('नवीन पासवर्ड किमान ८ अक्षरांचा असावा.');

    page.newPassword = 'secure-pass-123';
    page.confirmPassword = 'different';
    await page.updatePassword(new SubmitEvent('submit'));

    expect(updateUser).not.toHaveBeenCalled();
    expect(page.errorMessage()).toBe('दोन्ही पासवर्ड जुळत नाहीत.');
  });
});

function createPage({
  getSession,
  updateUser,
}: {
  getSession: ReturnType<typeof vi.fn>;
  updateUser: ReturnType<typeof vi.fn>;
}): ResetPasswordPage {
  TestBed.configureTestingModule({
    providers: [
      { provide: DOCUMENT, useValue: { defaultView: { navigator: { clipboard: { writeText: vi.fn() } } } } },
      {
        provide: SupabaseService,
        useValue: { client: { auth: { getSession, updateUser } } },
      },
    ],
  });

  return TestBed.runInInjectionContext(() => new ResetPasswordPage());
}
