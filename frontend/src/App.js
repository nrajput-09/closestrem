import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import AppLayout from './pages/AppLayout';
import { Toaster } from 'react-hot-toast';
import './index.css';

/**
 * Main Application Router
 * PHASE 1 CHANGES:
 * We completely removed the old paginated "Dashboard" and isolated "ChatRoom" routes.
 * Everything now flows through the unified "AppLayout" which contains the Discord-style Sidebar, Channels, and Chat.
 */
function App() {
  return (
    <Router>
      <div className="App">
        <Toaster position="bottom-right" toastOptions={{
          style: {
            background: 'var(--bg-floating)',
            color: 'var(--text-normal)',
            border: '1px solid var(--bg-tertiary)'
          }
        }} />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          
          {/* 
            The /dashboard route is now the entry point to the unified AppLayout.
            We keep the route name as /dashboard so existing redirects work, but it renders the full Discord clone UI.
          */}
          <Route path="/dashboard" element={<AppLayout />} />
          
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;