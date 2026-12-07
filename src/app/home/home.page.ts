import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonButton } from '@ionic/angular';
import { SupabaseService } from '../services/supabase.service';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonButton],
})
export class HomePage {
  private readonly router = inject(Router);

  constructor(private readonly supabase: SupabaseService) {}

  openLogin(): void {
    void this.router.navigateByUrl('/login');
  }

  previewSplash(): void {
    void this.router.navigateByUrl('/splash');
  }
}
