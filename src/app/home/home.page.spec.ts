import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { CitizenDashboardPage } from './home.page';

describe('CitizenDashboardPage', () => {
  let component: CitizenDashboardPage;
  let fixture: ComponentFixture<CitizenDashboardPage>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(CitizenDashboardPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
