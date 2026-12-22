import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  eyeOffOutline,
  eyeOutline,
  lockClosedOutline,
  mailOutline,
  personOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';

import { AuthService } from '../services/auth.service';
import { LanguageService } from '../services/language.service';
import { LanguageSelectorComponent } from '../shared/components/language-selector/language-selector.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [IonContent, IonIcon, LanguageSelectorComponent, RouterLink],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly language = inject(LanguageService);

  readonly email = signal('');
  readonly password = signal('');
  readonly showPassword = signal(false);
  readonly isLoading = signal(false);
  readonly capsLockOn = signal(false);
  readonly rememberMe = signal(false);
  readonly errorMessage = signal('');
  readonly canSubmit = computed(
    () => this.email().trim().includes('@') && this.password().length > 0 && !this.isLoading(),
  );

  constructor() {
    addIcons({
      eyeOffOutline,
      eyeOutline,
      lockClosedOutline,
      mailOutline,
      personOutline,
      shieldCheckmarkOutline,
    });
  }

  updateEmail(event: Event): void {
    this.email.set((event.target as HTMLInputElement).value);
  }

  updatePassword(event: Event): void {
    this.password.set((event.target as HTMLInputElement).value);
  }

  updateRememberMe(event: Event): void {
    this.rememberMe.set((event.target as HTMLInputElement).checked);
  }

  updateCapsLock(event: KeyboardEvent): void {
    this.capsLockOn.set(event.getModifierState('CapsLock'));
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  async onSubmit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const email = this.email().trim();
    const password = this.password();
    if (!email || !email.includes('@') || !password) {
      this.errorMessage.set('कृपया वैध ईमेल आणि पासवर्ड भरा.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');
    try {
      await this.auth.signIn(email, password);
      const currentSegments = this.router.parseUrl(this.router.url).root.children['primary']?.segments ?? [];
      if (currentSegments[0]?.path === 'login') {
        const navigated = await this.router.navigate(['/admin/website'], { replaceUrl: true });
        if (!navigated) {
          throw new Error('वेबसाइट व्यवस्थापन उघडता आले नाही.');
        }
      }
    } catch (err) {
      this.errorMessage.set(
        err instanceof Error && err.message === 'वेबसाइट व्यवस्थापन उघडता आले नाही.'
          ? err.message
          : 'लॉगिन अयशस्वी झाले. कृपया ईमेल आणि पासवर्ड तपासून पुन्हा प्रयत्न करा.',
      );
    } finally {
      this.isLoading.set(false);
    }
  }
}
