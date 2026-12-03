import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Componente radice: contiene solo il router-outlet. Gli stili globali sono in styles.scss. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('club-canin-frontend');
}
