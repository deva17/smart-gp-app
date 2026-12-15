import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import type { LocalBusinessRecord } from '../models/local-business';
import { LocalBusinessesService } from '../services/local-businesses.service';

import { SubdomainLocalBusinessesComponent } from './subdomain-local-businesses.component';

describe('SubdomainLocalBusinessesComponent', () => {
  const records: LocalBusinessRecord[] = [
    {
      id: 'business-1',
      gram_panchayat_id: 'tenant-1',
      subdomain: 'baudhnagar.smartgpo.in',
      category: 'कृषी व खते',
      business_name: 'जय किसान',
      subtitle: 'बियाणे व खते',
      contact_number: '9876543210',
      address_or_ward: 'मुख्य बाजार',
      photo_url: '—',
      valid_until: null,
      visible: true,
      sort_order: 0,
      updated_at: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'business-2',
      gram_panchayat_id: 'tenant-1',
      subdomain: 'baudhnagar.smartgpo.in',
      category: 'आरोग्य',
      business_name: 'आरोग्य सेवा',
      subtitle: 'क्लिनिक',
      contact_number: '—',
      address_or_ward: 'वार्ड २',
      photo_url: '',
      valid_until: null,
      visible: true,
      sort_order: 1,
      updated_at: '2026-01-01T00:00:00.000Z',
    },
  ];

  it('renders the directory and filters its cards by category', async () => {
    const getPublicBusinessesBySubdomain = vi.fn().mockResolvedValue(records);
    await TestBed.configureTestingModule({
      imports: [SubdomainLocalBusinessesComponent],
      providers: [{ provide: LocalBusinessesService, useValue: { getPublicBusinessesBySubdomain } }],
    }).compileComponents();

    const fixture = TestBed.createComponent(SubdomainLocalBusinessesComponent);
    fixture.componentRef.setInput('subdomain', 'baudhnagar.smartgpo.in');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(getPublicBusinessesBySubdomain).toHaveBeenCalledWith('baudhnagar.smartgpo.in');
    expect(fixture.nativeElement.textContent).toContain('गावातील स्थानिक व्यवसाय / सेवा');
    expect(fixture.nativeElement.querySelectorAll('.local-business-card')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.business-category-filters button')).toHaveLength(3);

    fixture.componentInstance.selectCategory('आरोग्य');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.local-business-card')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('आरोग्य सेवा');
    expect(fixture.nativeElement.textContent).not.toContain('जय किसान');
  });
});
