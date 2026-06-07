import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { register } from '../api';
import { toast } from 'react-hot-toast';

const Register = () => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await register(username, email, password);
      toast.success('Account created successfully! Please login.');
      navigate('/login');
    } catch (err) {
      toast.error(err.message || 'Failed to create account');
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h2>Create an account</h2>
        <p>Join CloseStream Discord today</p>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Email <span style={{ color: 'var(--red-danger)' }}>*</span>
            </label>
            <input
              type="email"
              className="discord-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Display Name <span style={{ color: 'var(--text-muted)', fontWeight: 'normal', textTransform: 'none' }}>(Optional)</span>
            </label>
            <input
              type="text"
              className="discord-input"
            />
          </div>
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
          <div style={{ marginBottom: '1.5rem' }}>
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
          
          <button type="submit" disabled={loading} className="discord-button">
            {loading ? 'Creating Account...' : 'Continue'}
          </button>
        </form>

        <p style={{ marginTop: '1rem', fontSize: '14px', textAlign: 'left' }}>
          <Link to="/login" style={{ color: 'var(--brand-color)', textDecoration: 'none' }}>Already have an account?</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
