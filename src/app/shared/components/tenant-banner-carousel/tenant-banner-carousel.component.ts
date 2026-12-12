import type { AfterViewInit, ElementRef, OnDestroy } from '@angular/core';
import { Component, Input, ViewChild, inject, signal } from '@angular/core';
import Swiper from 'swiper';
import { A11y, Autoplay, Keyboard, Navigation } from 'swiper/modules';
import type { SwiperOptions } from 'swiper/types';
import 'swiper/css';

import type { TenantBannerSlide } from '../../../models/tenant-site-config';
import { LanguageService } from '../../../services/language.service';

@Component({
  selector: 'app-tenant-banner-carousel',
  standalone: true,
  templateUrl: './tenant-banner-carousel.component.html',
  styleUrls: ['./tenant-banner-carousel.component.scss'],
})
export class TenantBannerCarouselComponent implements AfterViewInit, OnDestroy {
  @Input() slides: TenantBannerSlide[] = [];
  @Input() villageName = '';
  @Input() panchayatName = '';
  @Input() panchayatSamiti = '';
  @Input() district = '';
  @Input() state = '';

  @ViewChild('swiperContainer') private swiperContainer!: ElementRef<HTMLDivElement>;
  @ViewChild('previousButton') private previousButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('nextButton') private nextButton?: ElementRef<HTMLButtonElement>;

  readonly language = inject(LanguageService);
  readonly currentIndex = signal(0);
  readonly autoPlayEnabled = signal(false);

  private swiper?: Swiper;

  get sharedSlide(): TenantBannerSlide | null {
    return this.slides[0] ?? null;
  }

  get administrativeLocation(): string {
    const parts: string[] = [];

    if (this.panchayatSamiti.trim()) {
      parts.push(`${this.language.translate('panchayatSamiti')}: ${this.panchayatSamiti.trim()}`);
    }
    if (this.district.trim()) {
      parts.push(`${this.language.translate('district')}: ${this.district.trim()}`);
    }
    if (this.state.trim()) {
      parts.push(`${this.language.translate('state')}: ${this.state.trim()}`);
    }

    return parts.join(' • ');
  }

  ngAfterViewInit(): void {
    if (!this.slides.length) {
      return;
    }

    const hasMultipleSlides = this.slides.length > 1;
    const respectsReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const autoplayEnabled = hasMultipleSlides && !respectsReducedMotion;
    this.autoPlayEnabled.set(autoplayEnabled);

    const options: SwiperOptions = {
      modules: [A11y, Autoplay, Keyboard, Navigation],
      slidesPerView: 1,
      loop: hasMultipleSlides,
      grabCursor: hasMultipleSlides,
      keyboard: { enabled: true, onlyInViewport: true },
      autoplay: autoplayEnabled
        ? {
            delay: 6000,
            disableOnInteraction: false,
            pauseOnMouseEnter: true,
          }
        : false,
      navigation:
        hasMultipleSlides && this.previousButton && this.nextButton
          ? {
              prevEl: this.previousButton.nativeElement,
              nextEl: this.nextButton.nativeElement,
            }
          : false,
      a11y: {
        prevSlideMessage: this.language.translate('previousSlide'),
        nextSlideMessage: this.language.translate('nextSlide'),
      },
      on: {
        realIndexChange: (swiper) => this.currentIndex.set(swiper.realIndex),
      },
    };

    this.swiper = new Swiper(this.swiperContainer.nativeElement, options);
  }

  ngOnDestroy(): void {
    this.swiper?.destroy(true, true);
  }

  selectSlide(index: number): void {
    if (index < 0 || index >= this.slides.length) {
      return;
    }

    if (this.slides.length > 1) {
      this.swiper?.slideToLoop(index);
    } else {
      this.swiper?.slideTo(index);
    }
  }

  toggleAutoPlay(): void {
    if (!this.swiper?.autoplay) {
      return;
    }

    if (this.swiper.autoplay.running) {
      this.swiper.autoplay.stop();
    } else {
      this.swiper.autoplay.start();
    }

    this.autoPlayEnabled.set(this.swiper.autoplay.running);
  }
}
