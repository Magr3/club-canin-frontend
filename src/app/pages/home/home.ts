import { HttpClient } from '@angular/common/http';
import { Component, inject, OnInit, signal} from '@angular/core';


@Component({
  selector: 'app-home',
  imports: [],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home implements OnInit {

  users = signal<AppUser[]>([])

  httpClient = inject(HttpClient)

  ngOnInit(){

    this.httpClient.get<AppUser[]>('http://localhost:8080/user/list')
    .subscribe((listUsers) => {
      
      this.users.set(listUsers)
      
    })

  }

  
}


