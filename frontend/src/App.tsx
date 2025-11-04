import './App.css';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { AuthProvider } from './contexts/authContext';
import { ThemeProvider } from './contexts/themeContext';
import { CountryProvider } from './contexts/countryContext';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CountryProvider>
          <RouterProvider router={router} />
        </CountryProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
