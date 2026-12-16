import { describe, expect, it } from 'vitest';

import { UnderDevelopmentDialogService } from './under-development-dialog.service';

describe('UnderDevelopmentDialogService', () => {
  it('keeps the active dialog open until the user chooses an action', async () => {
    const service = new UnderDevelopmentDialogService();
    const pendingAction = service.show();

    expect(service.isOpen()).toBe(true);

    service.dismiss(false);

    await expect(pendingAction).resolves.toBe(false);
    expect(service.isOpen()).toBe(false);
  });

  it('returns to Website Management when the primary action is selected', async () => {
    const service = new UnderDevelopmentDialogService();
    const pendingAction = service.show();

    service.dismiss(true);

    await expect(pendingAction).resolves.toBe(true);
    expect(service.isOpen()).toBe(false);
  });

  it('reuses one active dialog promise and ignores extra dismissals', async () => {
    const service = new UnderDevelopmentDialogService();
    const firstAction = service.show();
    const secondAction = service.show();

    expect(secondAction).toBe(firstAction);

    service.dismiss(false);
    service.dismiss(true);

    await expect(firstAction).resolves.toBe(false);
  });
});
