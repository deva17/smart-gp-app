import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { TenantContentService } from '../services/tenant-content.service';

import { AdminPage } from './admin.page';

describe('AdminPage', () => {
  it('edits and saves village statistic values and image URLs', async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    const fixture = TestBed.createComponent(AdminPage);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.statistics-card-editor')).toHaveLength(4);
    expect(fixture.nativeElement.querySelectorAll('.portal-editor-item')).toHaveLength(21);

    const config = component.config;
    expect(config).not.toBeNull();
    if (!config) {
      throw new Error('Admin did not load the selected tenant configuration');
    }

    config.statistics.cards[0].value = '1540';
    config.statistics.cards[0].imageUrl = 'https://example.test/population.png';
    config.citizenPortal.certificateServices[0].documents[0] = 'अद्ययावत जन्म अहवाल';
    config.citizenPortal.administrativeOfficials[0].photoUrl = 'https://example.test/official.png';
    component.save();

    let savedValue = '';
    let savedImageUrl = '';
    let savedDocument = '';
    let savedPhotoUrl = '';
    TestBed.inject(TenantContentService)
      .getTenantConfig(config.slug)
      .subscribe((savedConfig) => {
        savedValue = savedConfig?.statistics.cards[0].value ?? '';
        savedImageUrl = savedConfig?.statistics.cards[0].imageUrl ?? '';
        savedDocument = savedConfig?.citizenPortal.certificateServices[0].documents[0] ?? '';
        savedPhotoUrl = savedConfig?.citizenPortal.administrativeOfficials[0].photoUrl ?? '';
      });

    expect(savedValue).toBe('1540');
    expect(savedImageUrl).toBe('https://example.test/population.png');
    expect(savedDocument).toBe('अद्ययावत जन्म अहवाल');
    expect(savedPhotoUrl).toBe('https://example.test/official.png');
  }, 20000);
});
