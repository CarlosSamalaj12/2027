import { Route, Routes } from 'react-router-dom';
import HomePage from '../pages/HomePage.jsx';
import PlayPage from '../pages/PlayPage.jsx';
import MemoryPage from '../pages/MemoryPage.jsx';
import WordSearchPage from '../pages/WordSearchPage.jsx';
import AdminPage from '../pages/AdminPage.jsx';
import TvPage from '../pages/TvPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/play" element={<PlayPage />} />
      <Route path="/memory" element={<MemoryPage />} />
      <Route path="/wordsearch" element={<WordSearchPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/tv" element={<TvPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
