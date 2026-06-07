import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { forgotPassword } from '../api';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: '', message: '' });
    setLoading(true);

    try {
      const response = await forgotPassword(email);
      setStatus({ type: 'success', message: response.message });
      setEmail('');
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="royal-card">
      <h2 className="royal-title">Lost Key</h2>
      <p className="royal-subtitle">We shall forge a new one for you</p>

      {status.message && (
        <div className={status.type === 'error' ? 'error-message' : 'success-message'}>
          {status.message}
        </div>
      )}

      <form className="royal-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="email">Email Address</label>
          <input
            type="email"
            id="email"
            className="royal-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="Enter your registered email"
          />
        </div>

        <button type="submit" className="royal-button" disabled={loading}>
          {loading ? 'Sending Ravens...' : 'Send Reset Link'}
        </button>
      </form>

      <div className="form-footer">
        Remembered your key? <Link to="/login">Return to gates</Link>
      </div>
    </div>
  );
};

export default ForgotPassword;
