import { Component, input } from '@angular/core';
import { MatChipsModule } from '@angular/material/chips';

@Component({
  selector: 'app-status-pill',
  imports: [MatChipsModule],
  template: `
    <mat-chip-set class="status-pill-set" aria-label="Statut">
      <mat-chip
        class="status-pill"
        [class.good]="tone() === 'good'"
        [class.warning]="tone() === 'warning'"
        [class.danger]="tone() === 'danger'"
        [class.info]="tone() === 'info'"
        [class.neutral]="tone() === 'neutral'"
      >
        {{ label() }}
      </mat-chip>
    </mat-chip-set>
  `,
  styles: `
    :host {
      display: inline-flex;
      max-width: 100%;
    }

    .status-pill-set {
      display: inline-flex;
      max-width: 100%;
    }

    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      min-height: 30px;
      max-width: 100%;
      padding: 0 0.75rem;
      border: 1px solid color-mix(in srgb, var(--app-muted) 22%, transparent);
      border-radius: 999px;
      color: var(--app-muted);
      background: color-mix(in srgb, var(--app-surface-soft) 88%, transparent);
      font-size: 0.78rem;
      font-weight: 800;
      line-height: 1;
      letter-spacing: 0;
      white-space: nowrap;
      cursor: default;
    }

    .status-pill::before {
      content: '';
      width: 8px;
      height: 8px;
      flex: 0 0 auto;
      border-radius: 999px;
      background: currentColor;
    }

    .good {
      color: var(--app-green);
      border-color: color-mix(in srgb, var(--app-green) 22%, transparent);
      background: color-mix(in srgb, var(--app-green) 12%, var(--app-surface-soft));
    }

    .warning {
      color: var(--app-amber);
      border-color: color-mix(in srgb, var(--app-amber) 22%, transparent);
      background: color-mix(in srgb, var(--app-amber) 12%, var(--app-surface-soft));
    }

    .danger {
      color: var(--app-rose);
      border-color: color-mix(in srgb, var(--app-rose) 22%, transparent);
      background: color-mix(in srgb, var(--app-rose) 12%, var(--app-surface-soft));
    }

    .info {
      color: var(--app-primary);
      border-color: color-mix(in srgb, var(--app-primary) 22%, transparent);
      background: color-mix(in srgb, var(--app-primary) 12%, var(--app-surface-soft));
    }

    .neutral {
      color: var(--app-muted);
      border-color: color-mix(in srgb, var(--app-muted) 22%, transparent);
      background: color-mix(in srgb, var(--app-surface-soft) 88%, transparent);
    }
  `,
})
export class StatusPillComponent {
  readonly label = input.required<string>();
  readonly tone = input<'good' | 'warning' | 'danger' | 'info' | 'neutral'>('neutral');
}
