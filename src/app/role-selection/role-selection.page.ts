import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { businessOutline, personOutline, storefrontOutline, peopleOutline, checkmarkCircle } from 'ionicons/icons';

export type AppRole = 'admin' | 'employee' | 'ward_member' | 'citizen';

@Component({
  selector: 'app-role-selection',
  standalone: true,
  imports: [IonContent, IonIcon],
  templateUrl: './role-selection.page.html',
  styleUrls: ['./role-selection.page.scss'],
})
export class RoleSelectionPage {
  private readonly router = inject(Router);
  selectedRole: AppRole | null = null;

  roles: Array<{ id: AppRole; title: string; description: string; icon: string }> = [
    { id: 'admin', title: 'Admin', description: 'Manage all panchayat operations', icon: 'business-outline' },
    { id: 'employee', title: 'Employee', description: 'Handle assigned government work', icon: 'person-outline' },
    { id: 'ward_member', title: 'Ward Member', description: 'Manage ward-level activities', icon: 'people-outline' },
    { id: 'citizen', title: 'Citizen', description: 'Access services and submit requests', icon: 'storefront-outline' },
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
