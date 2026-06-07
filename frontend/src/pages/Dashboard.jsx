import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser } from '../api';

const Dashboard = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [newRoomName, setNewRoomName] = useState('');
  
  useEffect(() => {
    const fetchUserAndRooms = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      try {
        const userData = await getCurrentUser(token);
        setUser(userData);
        
        // Fetch Rooms
        const response = await fetch('http://127.0.0.1:8000/rooms/', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
            const data = await response.json();
            setRooms(data);
        }
      } catch (err) {
        setError('Session expired. Please log in again.');
        localStorage.removeItem('token');
        navigate('/login');
      } finally {
        setLoading(false);
      }
    };

    fetchUserAndRooms();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const handleCreateRoom = async (e) => {
      e.preventDefault();
      if (!newRoomName.trim()) return;
      const token = localStorage.getItem('token');
      try {
          const response = await fetch('http://127.0.0.1:8000/rooms/', {
              method: 'POST',
              headers: { 
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}` 
              },
              body: JSON.stringify({ name: newRoomName })
          });
          if (response.ok) {
              const newRoom = await response.json();
              setRooms([...rooms, newRoom]);
              setNewRoomName('');
          } else {
              const err = await response.json();
              setError(err.detail);
          }
      } catch (e) {
          setError('Failed to create room');
      }
  };

  const handleDeleteRoom = async (roomId) => {
      const token = localStorage.getItem('token');
      try {
          const response = await fetch(`http://127.0.0.1:8000/rooms/${roomId}`, {
              method: 'DELETE',
              headers: { 
                  'Authorization': `Bearer ${token}` 
              }
          });
          if (response.ok || response.status === 204) {
              setRooms(rooms.filter(r => r.id !== roomId));
          } else {
              const err = await response.json();
              setError(err.detail || 'Failed to delete room');
          }
      } catch (e) {
          setError('Failed to delete room');
      }
  };

  if (loading) {
    return <div className="royal-subtitle">Summoning your court...</div>;
  }

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <h2 className="royal-title" style={{ margin: 0 }}>The Inner Sanctum</h2>
        <button onClick={handleLogout} className="dashboard-logout">
          Depart Realm
        </button>
      </div>
      
      {error && <div className="error-message">{error}</div>}

      <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <div className="royal-card" style={{ flex: '1', minWidth: '300px' }}>
            <h3 className="royal-title">Welcome, {user?.username}</h3>
            <p className="royal-subtitle" style={{ marginBottom: '1rem' }}>
              Your royal decrees await.
            </p>
            <p style={{ color: 'var(--text-secondary)' }}>
              <strong>Email:</strong> {user?.email}
            </p>
          </div>

          <div className="royal-card" style={{ flex: '2', minWidth: '300px' }}>
              <h3 className="royal-title" style={{ fontSize: '1.5rem' }}>Chat Chambers</h3>
              
              <form onSubmit={handleCreateRoom} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
                  <input 
                      type="text" 
                      className="royal-input" 
                      style={{ flex: 1 }} 
                      placeholder="New Chamber Name"
                      value={newRoomName}
                      onChange={(e) => setNewRoomName(e.target.value)}
                  />
                  <button type="submit" className="royal-button" style={{ margin: 0 }}>Forge</button>
              </form>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {rooms.length === 0 ? (
                      <p className="royal-subtitle">No chambers forged yet.</p>
                  ) : (
                      rooms.map(room => (
                          <div key={room.id} style={{ 
                              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                              padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '8px',
                              border: '1px solid var(--glass-border)'
                          }}>
                              <span style={{ fontWeight: 500 }}>{room.name}</span>
                              <div style={{ display: 'flex', gap: '0.5rem' }}>
                                  {room.created_by_id === user.id && (
                                      <button 
                                          onClick={() => handleDeleteRoom(room.id)}
                                          className="royal-button" 
                                          style={{ margin: 0, padding: '0.5rem 1rem', fontSize: '0.85rem', background: 'transparent', border: '1px solid var(--ruby-red)', color: 'var(--text-primary)' }}
                                      >
                                          Delete
                                      </button>
                                  )}
                                  <button 
                                      onClick={() => navigate(`/chat/${room.id}`)}
                                      className="royal-button" 
                                      style={{ margin: 0, padding: '0.5rem 1rem', fontSize: '0.85rem' }}
                                  >
                                      Enter
                                  </button>
                              </div>
                          </div>
                      ))
                  )}
              </div>
          </div>
      </div>
    </div>
  );
};

export default Dashboard;
