import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular';

@Component({
  selector: 'app-splash',
  standalone: true,
  imports: [IonContent],
  templateUrl: './splash.page.html',
  styleUrls: ['./splash.page.scss'],
})
export class SplashPage {
  private readonly router = inject(Router);

  ngOnInit() {
    window.setTimeout(() => {
      void this.router.navigateByUrl('/login', { replaceUrl: true });
    }, 2400);
  }
}
