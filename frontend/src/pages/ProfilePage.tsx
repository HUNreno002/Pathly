import { useAuthStore } from '../store/authStore';
import { User } from 'lucide-react';

export default function ProfilePage() {
  const { user } = useAuthStore();

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">Profil</h1>

      <div className="card">
        <div className="flex items-center space-x-4 mb-6">
          <div className="w-20 h-20 bg-primary-100 rounded-full flex items-center justify-center">
            <User className="w-10 h-10 text-primary-600" />
          </div>
          <div>
            <h2 className="text-2xl font-semibold text-gray-900">
              {user?.name || 'Névtelen felhasználó'}
            </h2>
            <p className="text-gray-600">{user?.email}</p>
          </div>
        </div>

        <div className="border-t border-gray-200 pt-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Fiók információk</h3>
          
          <div className="space-y-3">
            <div>
              <p className="text-sm text-gray-600">Email cím</p>
              <p className="font-medium text-gray-900">{user?.email}</p>
            </div>

            {user?.name && (
              <div>
                <p className="text-sm text-gray-600">Név</p>
                <p className="font-medium text-gray-900">{user.name}</p>
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-gray-200 pt-6 mt-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Beállítások</h3>
          <p className="text-sm text-gray-600">
            A járműbeállítások és útvonal-preferenciák az útvonaltervező oldalon állíthatók be.
          </p>
        </div>
      </div>
    </div>
  );
}
