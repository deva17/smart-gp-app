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
    expect(fixture.nativeElement.querySelectorAll('.slide-indicator')).toHaveLength(2);
  });

  it('shows one indicator for one slide', () => {
    fixture.componentInstance.slides = [
      {
        imageUrl: 'only-slide.jpg',
        title: { mr: 'ग्रामपंचायत', hi: 'ग्राम पंचायत', en: 'Gram Panchayat' },
        message: { mr: 'संदेश', hi: 'संदेश', en: 'Message' },
      },
    ];

    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.slide-indicator')).toHaveLength(1);
  });

  it('shows the configured Panchayat name and administrative hierarchy', () => {
    fixture.componentInstance.slides = [
      {
        imageUrl: 'only-slide.jpg',
        title: { mr: 'ग्रामपंचायत', hi: 'ग्राम पंचायत', en: 'Gram Panchayat' },
        message: { mr: 'संदेश', hi: 'संदेश', en: 'Message' },
      },
    ];
    fixture.componentInstance.villageName = 'Aandhali';
    fixture.componentInstance.panchayatName = 'Aandhali Gram Panchayat';
    fixture.componentInstance.panchayatSamiti = 'Man';
    fixture.componentInstance.district = 'Satara';
    fixture.componentInstance.state = 'Maharashtra';

    fixture.detectChanges();

    const heading = fixture.nativeElement.querySelector('.slide-copy h2');
    const administrativeDetails = fixture.nativeElement.querySelector('.administrative-details');

    expect(heading?.textContent).toContain('Aandhali');
    expect(administrativeDetails?.textContent).toContain('Man');
    expect(administrativeDetails?.textContent).toContain('Satara');
    expect(administrativeDetails?.textContent).toContain('Maharashtra');
  });
});
