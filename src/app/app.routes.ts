import { Routes } from '@angular/router';
import { PublicLayout } from './pages/public/public-layout/public-layout';
import { Homepage } from './pages/public/homepage/homepage';
import { NosCours } from './pages/public/nos-cours/nos-cours';
import { Contact } from './pages/public/contact/contact';
import { Home } from './pages/home/home';
import { Login } from './pages/login/login';
import { Page404 } from './pages/page404/page404';
import { DetailAppuser } from './pages/detail-appuser/detail-appuser';
import { EditAppuser } from './pages/edit-appuser/edit-appuser';

export const routes: Routes = [
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: '', component: Homepage, pathMatch: 'full' },
      { path: 'nos-cours', component: NosCours },
      { path: 'contact', component: Contact },
    ],
  },
  { path: 'login', component: Login },
  { path: 'home', component: Home },
  { path: 'user/create', component: EditAppuser },
  { path: 'user/update/:id', component: EditAppuser },
  { path: 'user/:id', component: DetailAppuser },
  { path: '**', component: Page404 },
];
