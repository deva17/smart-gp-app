import { Component, inject, signal } from '@angular/core';
import { IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { shieldCheckmarkOutline } from 'ionicons/icons';

import { AuthService } from '../services/auth.service';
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
    AppMobileInputComponent,
    AppPasswordInputComponent,
    AppButtonComponent,
  ],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  readonly language = inject(LanguageService);

  mobileNumber = '';
  password = '';
  readonly loading = signal(false);
  readonly errorMessage = signal('');

  constructor() {
    addIcons({ shieldCheckmarkOutline });
  }

  async onSubmit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (!/^\d{10}$/.test(this.mobileNumber.trim()) || !this.password) {
      this.errorMessage.set('Please enter a valid 10-digit mobile number and password.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');
    try {
      await this.auth.signInWithPhone(`+91${this.mobileNumber.trim()}`, this.password);
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Invalid login credentials.');
    } finally {
      this.loading.set(false);
    }
  }
}
