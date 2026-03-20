import React, { createContext, useState, useContext } from 'react';

const AuthContext = createContext();

const mockUser = { id: 'mock_user_1', email: 'local@mock.dev', name: 'Local Developer' };

export const AuthProvider = ({ children }) => {
  const [user] = useState(mockUser);

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: true,
      isLoadingAuth: false,
      isLoadingPublicSettings: false,
      authError: null,
      appPublicSettings: { id: 'mock', public_settings: {} },
      logout: () => console.log('logout called'),
      navigateToLogin: () => console.log('navigateToLogin called'),
      checkAppState: () => {},
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
