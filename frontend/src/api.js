const API_URL = process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000';

export const register = async (username, email, password) => {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password }),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || 'Registration failed');
  }
  return response.json();
};

export const login = async (username, password) => {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email: "dummy@email.com", password }),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || 'Login failed');
  }
  return response.json();
};

export const getCurrentUser = async (token) => {
  const response = await fetch(`${API_URL}/users/me`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  if (!response.ok) throw new Error('Not authenticated');
  return response.json();
};

export const getServers = async (token) => {
    const response = await fetch(`${API_URL}/servers/?token=${token}`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!response.ok) throw new Error('Failed to fetch servers');
    return response.json();
};

// --- PHASE 2: NEW SERVER MANAGEMENT APIS ---

export const createServer = async (token, serverName) => {
    const response = await fetch(`${API_URL}/servers/?token=${token}`, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ name: serverName })
    });
    if (!response.ok) throw new Error('Failed to create server');
    return response.json();
};

export const createInvite = async (token, serverId) => {
    const response = await fetch(`${API_URL}/servers/${serverId}/invites?token=${token}`, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ max_uses: 0, expires_in_hours: 24 })
    });
    if (!response.ok) throw new Error('Failed to generate invite');
    return response.json();
};

export const joinServer = async (token, inviteCode) => {
    const response = await fetch(`${API_URL}/servers/join/${inviteCode}?token=${token}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to join server');
    }
    return response.json();
};

// ---------------------------------------------

export const getChannelMessages = async (token, channelId) => {
    const response = await fetch(`${API_URL}/channels/${channelId}/messages`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!response.ok) throw new Error('Failed to fetch messages');
    return response.json();
};

export const forgotPassword = async (email) => {
  return new Promise((resolve) => {
      setTimeout(() => resolve({ message: "Password reset link sent!" }), 1000);
  });
};
