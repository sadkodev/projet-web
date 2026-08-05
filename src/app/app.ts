import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { map } from 'rxjs';

import { AuthService } from './core/auth/auth.service';
import { ThemeService } from './core/theme/theme.service';

interface NavItem {
  label: string;
  path: string;
  icon: string;
  exact?: boolean;
  adminOnly?: boolean;
  signedInOnly?: boolean;
}

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatDividerModule,
    MatIconModule,
    MatListModule,
    MatSidenavModule,
    MatToolbarModule,
    MatTooltipModule,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly breakpointObserver = inject(BreakpointObserver);
  protected readonly theme = inject(ThemeService);
  protected readonly auth = inject(AuthService);
  protected readonly isCompact = toSignal(
    this.breakpointObserver.observe('(max-width: 960px)').pipe(map((state) => state.matches)),
    { initialValue: false },
  );
  protected readonly drawerMode = computed(() => (this.isCompact() ? 'over' : 'side'));
  protected readonly drawerOpened = computed(() => !this.isCompact());

  protected readonly navItems: NavItem[] = [
    { label: 'Accueil', path: '/', icon: 'home', exact: true },
    { label: 'La communauté', path: '/communaute', icon: 'groups' },
    { label: 'Membres', path: '/membres', icon: 'badge' },
    { label: 'Projets', path: '/projets', icon: 'rocket_launch' },
    { label: 'Propositions', path: '/propositions', icon: 'lightbulb' },
    { label: 'Charte', path: '/charte', icon: 'gavel' },
    { label: 'Évolution', path: '/evolutions', icon: 'timeline' },
    { label: 'Mon espace', path: '/mon-espace', icon: 'space_dashboard', signedInOnly: true },
    { label: 'Administration', path: '/admin', icon: 'admin_panel_settings', adminOnly: true },
  ];

  protected onNavClick(drawer: MatSidenav): void {
    if (this.isCompact()) {
      void drawer.close();
    }
  }
}
