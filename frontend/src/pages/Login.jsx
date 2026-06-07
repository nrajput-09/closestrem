import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { login } from '../api';
import { toast } from 'react-hot-toast';

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await login(username, password);
      localStorage.setItem('token', data.access_token);
      toast.success('Successfully logged in!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message || 'Failed to login');
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h2>Welcome back!</h2>
        <p>We're so excited to see you again!</p>
        
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Username <span style={{ color: 'var(--red-danger)' }}>*</span>
            </label>
            <input
              type="text"
              className="discord-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Password <span style={{ color: 'var(--red-danger)' }}>*</span>
            </label>
            <input
              type="password"
              className="discord-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          
          <div style={{ marginBottom: '1.5rem', textAlign: 'left' }}>
            <Link to="/forgot-password" style={{ color: 'var(--brand-color)', fontSize: '14px', textDecoration: 'none' }}>Forgot your password?</Link>
          </div>

          <button type="submit" disabled={loading} className="discord-button">
            {loading ? 'Logging In...' : 'Log In'}
          </button>
        </form>
        
        <p style={{ marginTop: '1rem', fontSize: '14px', textAlign: 'left' }}>
          <span style={{ color: 'var(--text-muted)' }}>Need an account?</span> <Link to="/register" style={{ color: 'var(--brand-color)', textDecoration: 'none' }}>Register</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
