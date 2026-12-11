import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { businessOutline, personOutline, storefrontOutline, peopleOutline, checkmarkCircle } from 'ionicons/icons';

import type { TranslationKey } from '../i18n/translations';
import { LanguageService } from '../services/language.service';
import { LanguageSelectorComponent } from '../shared/components/language-selector/language-selector.component';

export type AppRole = 'admin' | 'employee' | 'ward_member' | 'citizen';

@Component({
  selector: 'app-role-selection',
  standalone: true,
  imports: [IonContent, IonIcon, LanguageSelectorComponent],
  templateUrl: './role-selection.page.html',
  styleUrls: ['./role-selection.page.scss'],
})
export class RoleSelectionPage {
  private readonly router = inject(Router);
  readonly language = inject(LanguageService);
  selectedRole: AppRole | null = null;

  roles: { id: AppRole; titleKey: TranslationKey; descriptionKey: TranslationKey; icon: string }[] = [
    { id: 'admin', titleKey: 'adminRole', descriptionKey: 'adminRoleDescription', icon: 'business-outline' },
    {
      id: 'employee',
      titleKey: 'employeeRole',
      descriptionKey: 'employeeRoleDescription',
      icon: 'person-outline',
    },
    {
      id: 'ward_member',
      titleKey: 'wardMemberRole',
      descriptionKey: 'wardMemberRoleDescription',
      icon: 'people-outline',
    },
    {
      id: 'citizen',
      titleKey: 'citizenRole',
      descriptionKey: 'citizenRoleDescription',
      icon: 'storefront-outline',
    },
  ];

  constructor() {
    addIcons({ businessOutline, personOutline, storefrontOutline, peopleOutline, checkmarkCircle });
  }

  selectRole(role: AppRole): void {
    this.selectedRole = role;
  }

  continue(): void {
    if (!this.selectedRole) return;
    sessionStorage.setItem('selectedRole', this.selectedRole);

    const route = this.selectedRole === 'citizen' ? '/citizen-dashboard' : '/home';
    void this.router.navigateByUrl(route, { replaceUrl: true });
  }
}
