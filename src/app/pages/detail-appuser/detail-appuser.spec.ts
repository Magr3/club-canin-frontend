import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DetailAppuser } from './detail-appuser';

describe('DetailAppuser', () => {
  let component: DetailAppuser;
  let fixture: ComponentFixture<DetailAppuser>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DetailAppuser],
    }).compileComponents();

    fixture = TestBed.createComponent(DetailAppuser);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
