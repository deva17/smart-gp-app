import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { shieldCheckmarkOutline } from 'ionicons/icons';

import { LanguageService } from '../services/language.service';
import { AppButtonComponent } from '../shared/components/app-button/app-button.component';
import { AppMobileInputComponent } from '../shared/components/app-mobile-input/app-mobile-input.component';
import { AppPasswordInputComponent } from '../shared/components/app-password-input/app-password-input.component';
import { LanguageSelectorComponent } from '../shared/components/language-selector/language-selector.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    IonContent,
    IonIcon,
    LanguageSelectorComponent,
    AppButtonComponent,
    AppMobileInputComponent,
    AppPasswordInputComponent,
  ],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
})
export class LoginPage {
  private readonly router = inject(Router);
  readonly language = inject(LanguageService);

  mobileNumber = '';
  password = '';

  constructor() {
    addIcons({ shieldCheckmarkOutline });
  }

  onSubmit(event: SubmitEvent): void {
    event.preventDefault();
    void this.router.navigateByUrl('/role-selection', { replaceUrl: true });
  }
}
