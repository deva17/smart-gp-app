import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../services/auth.service';
import { LanguageService } from '../services/language.service';

import { LoginPage } from './login.page';

describe('LoginPage', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('navigates to Website Management after successful login', async () => {
    const signIn = vi.fn().mockResolvedValue(undefined);
    const router = {
      url: '/login',
      parseUrl: vi.fn().mockReturnValue({
        root: { children: { primary: { segments: [{ path: 'login' }] } } },
      }),
      navigate: vi.fn().mockResolvedValue(true),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { signIn } },
        { provide: LanguageService, useValue: { translate: (key: string) => key } },
        { provide: Router, useValue: router },
      ],
    });

    const page = TestBed.runInInjectionContext(() => new LoginPage());
    page.email.set('operator@example.com');
    page.password.set('password');

    await page.onSubmit(new SubmitEvent('submit'));

    expect(signIn).toHaveBeenCalledWith('operator@example.com', 'password');
    expect(router.navigate).toHaveBeenCalledWith(['/admin/website'], { replaceUrl: true });
  });

  it('navigates an operator to Website Management after successful login', async () => {
    const router = {
      url: '/login',
      parseUrl: vi.fn().mockReturnValue({
        root: { children: { primary: { segments: [{ path: 'login' }] } } },
      }),
      navigate: vi.fn().mockResolvedValue(true),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { signIn: vi.fn().mockResolvedValue(undefined) } },
        { provide: LanguageService, useValue: { translate: (key: string) => key } },
        { provide: Router, useValue: router },
      ],
    });

    const page = TestBed.runInInjectionContext(() => new LoginPage());
    page.email.set('operator@example.com');
    page.password.set('password');
    await page.onSubmit(new SubmitEvent('submit'));

    expect(router.navigate).toHaveBeenCalledWith(['/admin/website'], { replaceUrl: true });
  });

  it('does not navigate when authentication fails', async () => {
    const signIn = vi.fn().mockRejectedValue(new Error('Invalid credentials'));
    const router = {
      url: '/login',
      parseUrl: vi.fn(),
      navigate: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { signIn } },
        { provide: LanguageService, useValue: { translate: (key: string) => key } },
        { provide: Router, useValue: router },
      ],
    });

    const page = TestBed.runInInjectionContext(() => new LoginPage());
    page.email.set('operator@example.com');
    page.password.set('wrong');

    await page.onSubmit(new SubmitEvent('submit'));

    expect(router.navigate).not.toHaveBeenCalled();
    expect(page.errorMessage()).toBe('लॉगिन अयशस्वी झाले. कृपया ईमेल आणि पासवर्ड तपासून पुन्हा प्रयत्न करा.');
  });

  it('rejects numeric IDs because login requires an email address', async () => {
    const signIn = vi.fn();
    const router = {
      url: '/login',
      parseUrl: vi.fn(),
      navigate: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { signIn } },
        { provide: LanguageService, useValue: { translate: (key: string) => key } },
        { provide: Router, useValue: router },
      ],
    });

    const page = TestBed.runInInjectionContext(() => new LoginPage());
    page.email.set('26818');
    page.password.set('password');

    await page.onSubmit(new SubmitEvent('submit'));

    expect(signIn).not.toHaveBeenCalled();
    expect(page.errorMessage()).toBe('कृपया वैध ईमेल आणि पासवर्ड भरा.');
  });
});
