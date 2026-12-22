import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { arrowBackOutline, checkmarkCircleOutline, mailOutline, shieldCheckmarkOutline } from 'ionicons/icons';

import { SupabaseService } from '../services/supabase.service';

@Component({
  selector: 'app-forgot-password-page',
  standalone: true,
  imports: [IonContent, IonIcon, RouterLink],
  templateUrl: './forgot-password.page.html',
  styleUrl: './forgot-password.page.scss',
})
export class ForgotPasswordPage {
  private readonly browserWindow = inject(DOCUMENT).defaultView;
  private readonly supabase = inject(SupabaseService).client;

  readonly email = signal('');
  readonly isSending = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly canSubmit = computed(() => this.email().trim().includes('@') && !this.isSending());

  constructor() {
    addIcons({ arrowBackOutline, checkmarkCircleOutline, mailOutline, shieldCheckmarkOutline });
  }

  updateEmail(event: Event): void {
    this.email.set((event.target as HTMLInputElement).value);
  }

  async sendResetLink(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.isSending()) {
      return;
    }

    const email = this.email().trim();
    if (!email || !email.includes('@')) {
      this.errorMessage.set('कृपया वैध ईमेल पत्ता टाका.');
      return;
    }

    this.isSending.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
    try {
      const redirectTo = this.browserWindow ? `${this.browserWindow.location.origin}/reset-password` : undefined;
      const { error } = await this.supabase.auth.resetPasswordForEmail(email, redirectTo ? { redirectTo } : undefined);
      if (error) {
        console.error('Supabase password reset email failed:', error.message);
        this.errorMessage.set('रीसेट लिंक पाठवता आली नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.');
        return;
      }

      this.successMessage.set('जर या ईमेलसाठी खाते असेल, तर पासवर्ड रीसेट लिंक पाठवली जाईल.');
    } catch (error) {
      console.error('Supabase password reset email failed:', error instanceof Error ? error.message : String(error));
      this.errorMessage.set('रीसेट लिंक पाठवता आली नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.');
    } finally {
      this.isSending.set(false);
    }
  }
}
