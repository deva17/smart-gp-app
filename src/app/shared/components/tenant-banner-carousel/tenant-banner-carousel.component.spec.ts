import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { TenantBannerCarouselComponent } from './tenant-banner-carousel.component';

describe('TenantBannerCarouselComponent', () => {
  let fixture: ComponentFixture<TenantBannerCarouselComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(TenantBannerCarouselComponent);
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('keeps one shared heading and message while multiple slides are shown', () => {
    fixture.componentInstance.slides = [
      {
        imageUrl: 'first.jpg',
        title: { mr: 'सर्वांसाठी सेवा', hi: 'सबके लिए सेवा', en: 'Services for everyone' },
        message: { mr: 'पहिला संदेश', hi: 'पहला संदेश', en: 'Shared message' },
      },
      {
        imageUrl: 'second.jpg',
        title: { mr: 'ग्रामसभा', hi: 'ग्राम सभा', en: 'Gram Sabha' },
        message: { mr: 'दुसरा संदेश', hi: 'दूसरा संदेश', en: 'Different message' },
      },
    ];

    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.slide-copy h2')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('.slide-copy > p:not(.slide-kicker)')).toHaveLength(1);
  });
});
