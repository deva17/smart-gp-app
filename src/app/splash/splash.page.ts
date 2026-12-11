import type { OnInit } from '@angular/core';
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular';

import { LanguageService } from '../services/language.service';
import { LanguageSelectorComponent } from '../shared/components/language-selector/language-selector.component';

@Component({
  selector: 'app-splash',
  standalone: true,
  imports: [IonContent, LanguageSelectorComponent],
  templateUrl: './splash.page.html',
  styleUrls: ['./splash.page.scss'],
})
export class SplashPage implements OnInit {
  private readonly router = inject(Router);
  readonly language = inject(LanguageService);

  ngOnInit(): void {
    window.setTimeout(() => {
      void this.router.navigateByUrl('/login', { replaceUrl: true });
    }, 2400);
  }
}
