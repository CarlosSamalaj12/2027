import { useId } from 'react';
import { Modal } from '../../../components/Modal.jsx';
import { PromoContent } from './PromoContent.jsx';

/**
 * Modal promocional del hotel. Se abre automáticamente al ganar y también desde el menú.
 */
export function PromoModal({ open, onClose, promo, playerId = null, exploreLabel }) {
  const titleId = useId();

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      variant="center"
      showClose
      closeLabel="Cerrar promoción"
      className="border border-gold-500/30 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.9)]"
    >
      <div className="thin-scrollbar max-h-[90dvh] overflow-y-auto overscroll-contain">
        <PromoContent
          promo={promo}
          playerId={playerId}
          titleId={titleId}
          onExplore={onClose}
          exploreLabel={exploreLabel}
        />
      </div>
    </Modal>
  );
}
