import { Routes } from '@angular/router';
import { barberGuard } from './auth/barber.guard';
import { sessionGuard } from './auth/session.guard';

export const routes: Routes = [
  {
    path: 'pag-inicial',
    loadComponent: () => import('./pag-inicial/pag-inicial').then(m => m.PaginaInicial),
  },
  {
    path: 'meus-agendamentos',
    canActivate: [sessionGuard],
    loadComponent: () => import('./pages/meus-agendamentos/meus-agendamentos').then(m => m.MeusAgendamentosComponent),
  },
  {
    path: 'auth/google/callback',
    loadComponent: () => import('./auth/google-callback').then(m => m.GoogleCallbackComponent),
  },
  { path: '', pathMatch: 'full', redirectTo: 'pag-inicial' },
  {
    path: 'barbearias',
    loadComponent: () => import('./pages/barbearias-busca/barbearias-busca').then(m => m.BarbeariasBuscaComponent),
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then(m => m.LoginComponent),
  },
  {
    path: 'registro',
    loadComponent: () => import('./pages/registro/registro').then(m => m.RegistroComponent),
  },
  {
    path: 'perfil',
    canActivate: [sessionGuard],
    loadComponent: () => import('./pages/perfil/perfil').then(m => m.PerfilComponent),
  },
  {
    path: 'agendar/:slug',
    loadComponent: () =>
      import('./pages/agendar/agendar').then((m) => m.AgendarComponent),
  },
  {
    path: 'dashboard',
    canActivate: [barberGuard],
    canActivateChild: [barberGuard],
    loadComponent: () =>
      import('./pages/dashboard/dashboard').then((m) => m.DashboardComponent),
    children: [
      { path: 'suporte', loadComponent: () => import('./pages/dashboard/suporte/suporte').then(m => m.SuporteComponent) },
      {
        path: 'clientes',
        loadComponent: () => import('./pages/dashboard/clientes/clientes').then(m => m.ClientesComponent),
      },
      {
        path: 'planos/pagamento',
        loadComponent: () => import('./pages/dashboard/pagamento/pagamento').then(m => m.PagamentoComponent),
      },
      {
        path: 'planos/retorno',
        loadComponent: () => import('./pages/dashboard/pagamento/retorno/retorno').then(m => m.RetornoPagamentoComponent),
      },
      {
        path: 'barbearias',
        loadComponent: () =>
          import('./pages/dashboard/barbearias-list/barbearias-list').then((m) => m.BarbeariasListComponent),
      },
      {
        path: 'barbearias/nova',
        loadComponent: () =>
          import('./pages/dashboard/barbearia-form/barbearia-form').then((m) => m.BarbeariaFormComponent),
      },
      {
        path: 'barbearias/:id',
        loadComponent: () =>
          import('./pages/dashboard/barbearia-form/barbearia-form').then((m) => m.BarbeariaFormComponent),
      },
      {
        path: 'agenda',
        loadComponent: () =>
          import('./pages/dashboard/agenda/agenda').then((m) => m.AgendaComponent),
      },
      {
        path: 'planos',
        loadComponent: () => import('./pages/dashboard/planos/planos').then((m) => m.PlanosComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'barbearias' },
];
