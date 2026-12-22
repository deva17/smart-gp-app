import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SupabaseService } from '../services/supabase.service';

import { ForgotPasswordPage } from './forgot-password.page';

describe('ForgotPasswordPage', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('sends a reset email to the trimmed address', async () => {
    const resetPasswordForEmail = vi.fn().mockResolvedValue({ error: null });
    TestBed.configureTestingModule({
      providers: [
        { provide: DOCUMENT, useValue: { defaultView: { location: { origin: 'https://smartgpo.in' } } } },
        {
          provide: SupabaseService,
          useValue: { client: { auth: { resetPasswordForEmail } } },
        },
      ],
    });

    const page = TestBed.runInInjectionContext(() => new ForgotPasswordPage());
    page.email.set(' operator@example.com ');
    await page.sendResetLink(new SubmitEvent('submit'));

    expect(resetPasswordForEmail).toHaveBeenCalledWith('operator@example.com', {
      redirectTo: 'https://smartgpo.in/reset-password',
    });
    expect(page.successMessage()).toContain('पासवर्ड रीसेट लिंक पाठवली जाईल');
    expect(page.errorMessage()).toBe('');
  });

  it('shows a Marathi error when Supabase rejects the reset request', async () => {
    const resetPasswordForEmail = vi.fn().mockResolvedValue({
      error: new Error('Email service unavailable'),
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: DOCUMENT, useValue: { defaultView: { location: { origin: 'https://smartgpo.in' } } } },
        {
          provide: SupabaseService,
          useValue: { client: { auth: { resetPasswordForEmail } } },
        },
      ],
    });

    const page = TestBed.runInInjectionContext(() => new ForgotPasswordPage());
    page.email.set('operator@example.com');
    await page.sendResetLink(new SubmitEvent('submit'));

    expect(page.successMessage()).toBe('');
    expect(page.errorMessage()).toContain('रीसेट लिंक पाठवता आली नाही');
  });
});
