import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class UnderDevelopmentDialogService {
  readonly isOpen = signal(false);

  private activeDialog: Promise<boolean> | null = null;
  private resolveDialog: ((goToWebsite: boolean) => void) | null = null;

  show(): Promise<boolean> {
    if (this.activeDialog) {
      return this.activeDialog;
    }

    this.isOpen.set(true);
    this.activeDialog = new Promise((resolve) => {
      this.resolveDialog = resolve;
    });
    return this.activeDialog;
  }

  dismiss(goToWebsite = false): void {
    if (!this.resolveDialog) {
      return;
    }

    const resolve = this.resolveDialog;
    this.resolveDialog = null;
    this.activeDialog = null;
    this.isOpen.set(false);
    resolve(goToWebsite);
  }
}
