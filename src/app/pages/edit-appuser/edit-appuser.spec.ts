import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditAppuser } from './edit-appuser';

describe('EditAppuser', () => {
  let component: EditAppuser;
  let fixture: ComponentFixture<EditAppuser>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditAppuser],
    }).compileComponents();

    fixture = TestBed.createComponent(EditAppuser);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
