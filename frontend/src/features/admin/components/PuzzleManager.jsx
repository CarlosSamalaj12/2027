import { Frame, Info } from 'lucide-react';
import { EmptyState } from '../../../components/EmptyState.jsx';
import { PuzzleForm } from './PuzzleForm.jsx';
import { PuzzleCard } from './PuzzleCard.jsx';

/**
 * Gestión completa de obras: alta con conversión WebP, edición y eliminación.
 */
export function PuzzleManager({ puzzles, targetPuzzles, hasProgress, busy, onAdd, onEdit, onDelete }) {
  const ordered = [...puzzles].sort((a, b) => a.order - b.order);
  const isAdding = busy === 'addPuzzle';

  return (
    <div className="space-y-6">
      <section className="glass-panel rounded-[24px] p-4 sm:p-6">
        <div className="mb-4">
          <p className="eyebrow">Nueva obra</p>
          <h3 className="mt-1 font-display text-[2rem] font-semibold leading-none text-cream-50">
            Añadir a la galería
          </h3>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-cream-300">
            Cada imagen se convierte a WebP y se sirve con caché inmutable. Las obras se juegan en el orden en que las agregas. Meta actual: <strong className="font-semibold text-gold-200">{targetPuzzles || 0} {targetPuzzles === 1 ? 'obra' : 'obras'}</strong>.
          </p>
        </div>
        <PuzzleForm mode="create" onSubmit={onAdd} busy={isAdding} hasProgress={hasProgress} />
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">En exhibición</p>
            <h3 className="mt-1 font-display text-[2rem] font-semibold leading-none text-cream-50">
              Obras de la noche
              <span className="ml-2 font-sans text-sm font-semibold text-gold-300">{ordered.length}</span>
            </h3>
          </div>
        </div>

        {ordered.length === 0 ? (
          <EmptyState
            icon={Frame}
            title="La galería está vacía"
            description="Sube la primera imagen arriba. En cuanto exista una obra, la meta se abrirá en 1 rompecabezas y los invitados podrán entrar."
          />
        ) : (
          <div className="space-y-3">
            {ordered.map((puzzle, index) => (
              <PuzzleCard
                key={puzzle.id}
                puzzle={puzzle}
                index={index}
                busy={busy}
                hasProgress={hasProgress}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}

        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-cream-50/6 bg-ink-950/30 px-3.5 py-3 text-[11px] leading-relaxed text-cream-400">
          <Info size={15} className="mt-0.5 shrink-0 text-gold-400" aria-hidden="true" />
          <p>
            Cambiar la meta, eliminar una obra o modificar su imagen/cuadrícula reinicia el avance y el ganador. Añadir una obra nueva al final no interrumpe la partida en curso.
          </p>
        </div>
      </section>
    </div>
  );
}
