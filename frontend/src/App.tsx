import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import SavedRoutesPage from './pages/SavedRoutesPage';
import ProfilePage from './pages/ProfilePage';

function App() {
  const { isAuthenticated } = useAuthStore();

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={!isAuthenticated ? <LoginPage /> : <Navigate to="/" />} />
        <Route path="register" element={!isAuthenticated ? <RegisterPage /> : <Navigate to="/" />} />
        <Route 
          path="saved-routes" 
          element={isAuthenticated ? <SavedRoutesPage /> : <Navigate to="/login" />} 
        />
        <Route 
          path="profile" 
          element={isAuthenticated ? <ProfilePage /> : <Navigate to="/login" />} 
        />
      </Route>
    </Routes>
  );
}

export default App;
