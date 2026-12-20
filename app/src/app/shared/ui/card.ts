import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Card genérico de conteúdo.
 */
@Component({
  selector: 'app-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card" [class.card--destaque]="destaque()">
      @if (titulo() || subtitulo() || acoes()) {
        <header class="card__header">
          <div class="card__titulos">
            @if (titulo(); as t) {
              <h2 class="card__titulo">{{ t }}</h2>
            }
            @if (subtitulo(); as s) {
              <p class="card__subtitulo">{{ s }}</p>
            }
          </div>
          @if (acoes()) {
            <div class="card__acoes">
              <ng-content select="[cardAcoes]" />
            </div>
          }
        </header>
      }
      <div class="card__corpo">
        <ng-content />
      </div>
      @if (rodape()) {
        <footer class="card__rodape">
          <ng-content select="[cardRodape]" />
        </footer>
      }
    </section>
  `,
  styleUrl: './card.scss',
})
export class Card {
  readonly titulo = input<string>();
  readonly subtitulo = input<string>();
  readonly destaque = input<boolean>(false);
  readonly acoes = input<boolean>(false);
  readonly rodape = input<boolean>(false);
}
