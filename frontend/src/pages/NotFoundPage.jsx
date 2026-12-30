import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/EmptyState.jsx';
import { GalleryLayout } from '../layouts/GalleryLayout.jsx';

export default function NotFoundPage() {
  return (
    <GalleryLayout>
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <EmptyState
          icon={Compass}
          title="Esta sala no está en el mapa"
          description="La página que buscas no existe o cambió de lugar. Vuelve a la invitación para tomar tu lugar en la galería."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link to="/" className="btn-primary">
                Volver a la invitación
              </Link>
              <Link to="/tv" className="btn-secondary">
                Pantalla del salón
              </Link>
            </div>
          }
          className="w-full max-w-lg border-solid"
        />
      </div>
    </GalleryLayout>
  );
}
