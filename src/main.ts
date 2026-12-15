import { inject, provideAppInitializer } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  RouteReuseStrategy,
  provideRouter,
  withComponentInputBinding,
  withPreloading,
  PreloadAllModules,
} from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular';

import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { GP_SYNC_TRANSPORT } from './app/core/gp-store.service';
import { LanguageService } from './app/services/language.service';
import { SupabaseGpSyncTransportService } from './app/services/supabase-gp-sync-transport.service';

bootstrapApplication(AppComponent, {
  providers: [
    provideAppInitializer(() => inject(LanguageService).initialize()),
    { provide: GP_SYNC_TRANSPORT, useExisting: SupabaseGpSyncTransportService },
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular(),
    provideRouter(routes, withPreloading(PreloadAllModules), withComponentInputBinding()),
  ],
});
