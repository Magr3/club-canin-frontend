import { HttpClient } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-detail-appuser',
  imports: [],
  templateUrl: './detail-appuser.html',
  styleUrl: './detail-appuser.scss',
})
export class DetailAppuser implements OnInit{

  route = inject(ActivatedRoute)
  httpClient = inject(HttpClient)
  // I cani appartengono solo ai Member (owner): presenti nella risposta solo per un proprietario.
  user = signal<(AppUser & { dogs?: Dog[] }) | null>(null)


  ngOnInit(){

    this.route.params.subscribe((parameter) => {
      const id = +parameter['id']

      if (Number.isNaN(id)){
        alert('ID non valide')
      } else {
        this.httpClient
        .get<AppUser & { dogs?: Dog[] }>('http://localhost:8080/user/' + id)
        .subscribe((user) => this.user.set(user))

      }
    }) 
  }
}