import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon, IonInput } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { shieldCheckmarkOutline } from 'ionicons/icons';

import { AuthService } from '../services/auth.service';
import { LanguageService } from '../services/language.service';
import { AppButtonComponent } from '../shared/components/app-button/app-button.component';
import { LanguageSelectorComponent } from '../shared/components/language-selector/language-selector.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, IonContent, IonIcon, IonInput, LanguageSelectorComponent, AppButtonComponent],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  readonly language = inject(LanguageService);

  email = '';
  password = '';
  readonly loading = signal(false);
  readonly errorMessage = signal('');

  constructor() {
    addIcons({ shieldCheckmarkOutline });
  }

  async onSubmit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (!this.email.trim() || !this.password) {
      this.errorMessage.set('Please enter email and password.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');
    try {
      await this.auth.signIn(this.email, this.password);
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Invalid login credentials.');
    } finally {
      this.loading.set(false);
    }
  }
}
