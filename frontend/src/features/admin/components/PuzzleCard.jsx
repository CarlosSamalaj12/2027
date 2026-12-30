import { useState } from 'react';
import { LoaderCircle, Pencil, Trash2 } from 'lucide-react';
import { assetUrl } from '../../../services/api.js';
import { formatBytes } from '../../../utils/imageFile.js';
import { PuzzleForm } from './PuzzleForm.jsx';

/**
 * Tarjeta de una obra existente con edición inline y eliminación confirmada.
 */
export function PuzzleCard({ puzzle, index, busy, hasProgress, onEdit, onDelete }) {
  const [editing, setEditing] = useState(false);
  const isDeleting = busy === 'removePuzzle';
  const isSaving = busy === 'editPuzzle';
  const anyBusy = Boolean(busy);

  const handleEdit = async (values) => {
    const result = await onEdit(puzzle.id, values);
    if (result) setEditing(false);
    return result;
  };

  const handleDelete = () => {
    const extra = hasProgress
      ? ' Se reiniciará el avance y el ganador actual de la partida.'
      : '';
    if (window.confirm(`¿Eliminar la obra «${puzzle.title}»? Esta acción no se puede deshacer.${extra}`)) {
      onDelete(puzzle.id);
    }
  };

  return (
    <article className="rounded-2xl border border-cream-50/8 bg-ink-950/35 p-3.5 sm:p-4">
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center">
        <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl border border-gold-500/25 bg-ink-950 sm:w-36">
          <img
            src={assetUrl(puzzle.imageUrl)}
            alt={`Obra: ${puzzle.title}`}
            className="h-full w-full object-cover"
            decoding="async"
          />
          <span className="absolute left-2 top-2 rounded-full border border-gold-300/30 bg-ink-950/75 px-2 py-0.5 text-[10px] font-bold text-gold-200 backdrop-blur-sm">
            Obra {String(index + 1).padStart(2, '0')}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <h4 className="truncate font-display text-2xl font-semibold leading-tight text-cream-50">
            {puzzle.title}
          </h4>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <span className="chip !normal-case !tracking-normal">{puzzle.cols} × {puzzle.rows} · {puzzle.pieceCount} piezas</span>
            <span className="chip !normal-case !tracking-normal">{puzzle.width} × {puzzle.height} px</span>
            <span className="chip !normal-case !tracking-normal !border-success/25 !text-success">
              WebP · {formatBytes(puzzle.sizeBytes)}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing((value) => !value)}
            disabled={anyBusy}
            aria-expanded={editing}
            className="btn-secondary !min-h-[40px] !px-3.5 !py-1.5 !text-xs"
          >
            {isSaving ? (
              <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Pencil size={14} aria-hidden="true" />
            )}
            {editing ? 'Cerrar edición' : 'Editar'}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={anyBusy}
            aria-label={`Eliminar obra ${puzzle.title}`}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-danger/25 bg-danger/10 text-danger transition hover:border-danger/60 hover:bg-danger/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDeleting ? (
              <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {editing ? (
        <div className="mt-4 border-t border-cream-50/8 pt-4">
          <PuzzleForm
            mode="edit"
            initialPuzzle={puzzle}
            onSubmit={handleEdit}
            onCancel={() => setEditing(false)}
            busy={isSaving}
            hasProgress={hasProgress}
          />
        </div>
      ) : null}
    </article>
  );
}
