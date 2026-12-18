import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '@/i18n';
import { ThemeProvider } from '@/themes/ThemeProvider';
import { ToastProvider } from '@/components/common/Toast';
import { useSession } from '@/features/auth/useSession';
import Landing from '@/pages/Landing';
import Lobby from '@/pages/Lobby';
import Room from '@/pages/Room';
import RoomLayout from '@/features/rooms/RoomLayout';
import GamePage from '@/pages/GamePage';
import GalleryPage from '@/pages/GalleryPage';
import DemoGallery from '@/pages/DemoGallery';
import DemoDevil from '@/pages/DemoDevil';
import DemoGame from '@/pages/DemoGame';
import Library from '@/pages/Library';
import AiCorner from '@/pages/AiCorner';
import Demo from '@/pages/Demo';

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useSession();
  if (loading) return null;
  return user ? <>{children}</> : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <I18nProvider>
      <ThemeProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/join/:code" element={<Landing />} />
              <Route path="/demo" element={<Demo />} />
              <Route path="/demo/devil" element={<DemoDevil />} />
              <Route path="/demo/games/:gameId" element={<DemoGame />} />
              <Route path="/demo/gallery" element={<DemoGallery />} />
              <Route path="/lobby" element={<Protected><Lobby /></Protected>} />
              <Route path="/room/:code" element={<Protected><RoomLayout /></Protected>}>
                <Route index element={<Room />} />
                <Route path="games/:gameId" element={<GamePage />} />
                <Route path="gallery" element={<GalleryPage />} />
              </Route>
              <Route path="/library" element={<Protected><Library /></Protected>} />
              <Route path="/ai" element={<Protected><AiCorner /></Protected>} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}
