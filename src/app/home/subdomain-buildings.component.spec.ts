import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { GovernmentBuildingsConfig } from '../models/government-buildings';
import { GpBuildingsService } from '../services/gp-buildings.service';

import { SubdomainBuildingsComponent } from './subdomain-buildings.component';

describe('SubdomainBuildingsComponent', () => {
  const config: GovernmentBuildingsConfig = {
    gram_panchayat_id: 'tenant-1',
    subdomain: 'baudhnagar.smartgpo.in',
    visible: true,
    title: 'शासकीय इमारती',
    subtitle: '',
    villages: [
      {
        id: 'village-1',
        villageName: 'बौधनगर',
        settlementLabel: 'मुख्य गाव',
        visible: true,
        buildings: [
          {
            id: 'building-1',
            categoryBadge: 'शाळा',
            buildingName: 'जिल्हा परिषद शाळा',
            settlement: '',
            photoUrl: 'https://example.test/school.jpg',
            visible: true,
          },
          {
            id: 'building-hidden',
            categoryBadge: 'आरोग्य',
            buildingName: 'लपवलेले केंद्र',
            settlement: '',
            photoUrl: '',
            visible: false,
          },
        ],
      },
      {
        id: 'village-hidden',
        villageName: 'लपवलेली वाडी',
        visible: false,
        buildings: [],
      },
    ],
  };

  it('fetches the subdomain record and renders only visible villages and buildings', async () => {
    const getPublicBuildingsBySubdomain = vi.fn(() => of({ config, fromCache: false }));
    await TestBed.configureTestingModule({
      imports: [SubdomainBuildingsComponent],
      providers: [{ provide: GpBuildingsService, useValue: { getPublicBuildingsBySubdomain } }],
    }).compileComponents();

    const fixture = TestBed.createComponent(SubdomainBuildingsComponent);
    fixture.componentRef.setInput('subdomain', config.subdomain);
    fixture.detectChanges();

    expect(getPublicBuildingsBySubdomain).toHaveBeenCalledWith(config.subdomain);
    expect(fixture.nativeElement.textContent).toContain('जिल्हा परिषद शाळा');
    expect(fixture.nativeElement.textContent).not.toContain('लपवलेले केंद्र');
    expect(fixture.nativeElement.textContent).not.toContain('लपवलेली वाडी');
    expect(fixture.nativeElement.querySelectorAll('.public-building-card')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.village-building-count').textContent).toContain('१ इमारत');

    fixture.componentInstance.selectVillage('village-1');
    fixture.detectChanges();
    expect(fixture.componentInstance.displayedVillages()).toHaveLength(1);
  });

  it('does not render a hidden buildings section', async () => {
    await TestBed.configureTestingModule({
      imports: [SubdomainBuildingsComponent],
      providers: [
        {
          provide: GpBuildingsService,
          useValue: {
            getPublicBuildingsBySubdomain: () => of({ config: { ...config, visible: false }, fromCache: false }),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(SubdomainBuildingsComponent);
    fixture.componentRef.setInput('subdomain', config.subdomain);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.government-buildings-section')).toBeNull();
  });
});
