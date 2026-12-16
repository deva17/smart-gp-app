import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import { AuthService } from '../services/auth.service';
import { HostContextService } from '../services/host-context.service';
import { LanguageService } from '../services/language.service';

import { HostLandingPage } from './host-landing.page';

describe('HostLandingPage', () => {
  it('redirects an authenticated admin to Website Management', async () => {
    const router = {
      url: '/',
      parseUrl: vi.fn().mockReturnValue({ root: { children: { primary: { segments: [] } } } }),
      navigateByUrl: vi.fn().mockResolvedValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [HostLandingPage],
      providers: [
        { provide: Router, useValue: router },
        { provide: HostContextService, useValue: { context: { mode: 'admin' } } },
        {
          provide: AuthService,
          useValue: {
            initialized: signal(true),
            user: signal({ id: 'user-1' }),
          },
        },
        { provide: LanguageService, useValue: { translate: (key: string) => key } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HostLandingPage);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin/website', { replaceUrl: true });
  });

  it('redirects an authenticated operator to Website Management', async () => {
    const router = {
      url: '/',
      parseUrl: vi.fn().mockReturnValue({ root: { children: { primary: { segments: [] } } } }),
      navigateByUrl: vi.fn().mockResolvedValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [HostLandingPage],
      providers: [
        { provide: Router, useValue: router },
        { provide: HostContextService, useValue: { context: { mode: 'admin' } } },
        {
          provide: AuthService,
          useValue: {
            initialized: signal(true),
            user: signal({ id: 'operator-1' }),
          },
        },
        { provide: LanguageService, useValue: { translate: (key: string) => key } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HostLandingPage);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin/website', { replaceUrl: true });
  });
});
