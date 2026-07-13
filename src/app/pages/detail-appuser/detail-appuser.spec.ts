import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';

import { DetailAppuser } from './detail-appuser';

describe('DetailAppuser', () => {
  let component: DetailAppuser;
  let fixture: ComponentFixture<DetailAppuser>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DetailAppuser],
      providers: [
        // Route con un :id valido, così ngOnInit prende il ramo felice (niente alert) e
        // la richiesta HTTP viene intercettata dal backend di testing.
        { provide: ActivatedRoute, useValue: { params: of({ id: '1' }) } },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DetailAppuser);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
