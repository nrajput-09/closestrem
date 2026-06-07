import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser, getServers, createServer, joinServer, createInvite } from '../api';
import ChatRoom from './ChatRoom';
import HomePanel from './HomePanel';
import VoiceRoom from './VoiceRoom';
import UserSettings from '../components/UserSettings';
import { Toaster, toast } from 'react-hot-toast';

const AppLayout = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [servers, setServers] = useState([]);
  const [activeServerId, setActiveServerId] = useState(null);
  const [activeChannelId, setActiveChannelId] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Modals state
  const [showServerModal, setShowServerModal] = useState(false);
  const [serverAction, setServerAction] = useState('create'); // 'create' or 'join'
  const [serverInput, setServerInput] = useState('');
  
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [showSettings, setShowSettings] = useState(false);

  const token = localStorage.getItem('token');
  const API_URL = 'http://127.0.0.1:8000';

  const handleAddFriend = async (username, e) => {
      e.stopPropagation();
      try {
          const res = await fetch(`${API_URL}/friends/request?username=${username}&token=${token}`, {
              method: 'POST',
              headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) {
              toast.success(`Friend request sent to ${username}!`);
          } else {
              const err = await res.json();
              toast.error(err.detail || "Failed to send request");
          }
      } catch (e) {
          toast.error(e.message);
      }
  };

  useEffect(() => {
    if (!token) {
      navigate('/login');
      return;
    }

    const initData = async () => {
      // Set Theme
      document.body.setAttribute('data-theme', localStorage.getItem('theme') || 'dark');
      
      try {
        const userData = await getCurrentUser(token);
        setUser(userData);

        const serversData = await getServers(token);
        setServers(serversData);

        if (serversData.length > 0) {
          setActiveServerId(serversData[0].id);
          const firstTextChannel = serversData[0].channels.find(c => c.channel_type === 'text');
          if (firstTextChannel) setActiveChannelId(firstTextChannel.id);
        }
      } catch (err) {
        navigate('/login');
      }
    };

    initData();
  }, [navigate, token]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const handleServerAction = async (e) => {
      e.preventDefault();
      if (!serverInput.trim()) return;

      try {
          let newServer;
          if (serverAction === 'create') {
              newServer = await createServer(token, serverInput);
          } else {
              newServer = await joinServer(token, serverInput);
          }
          
          setServers([...servers, newServer]);
          setActiveServerId(newServer.id);
          const firstText = newServer.channels.find(c => c.channel_type === 'text');
          if (firstText) setActiveChannelId(firstText.id);
          
          setShowServerModal(false);
          setServerInput('');
          toast.success(`Successfully ${serverAction}ed server!`);
      } catch (err) {
          toast.error(err.message);
      }
  };

  const handleGenerateInvite = async () => {
      if (!activeServerId) return;
      try {
          const invite = await createInvite(token, activeServerId);
          setInviteCode(invite.code);
          setShowInviteModal(true);
          toast.success("Invite generated!");
      } catch (err) {
          toast.error("Failed to generate invite. You may lack permissions.");
      }
  };

  if (!user) return <div className="auth-container"><p style={{color: 'white'}}>Loading Discord Workspace...</p></div>;

  const activeServer = servers.find(s => s.id === activeServerId);

  return (
    <div className="app-layout">
      
      {/* Sidebar Toggle Button */}
      <button 
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          style={{ 
              position: 'absolute', 
              top: 12, 
              left: sidebarCollapsed ? 12 : 320, 
              zIndex: 9999, 
              background: 'var(--bg-tertiary)', 
              color: 'var(--text-muted)', 
              border: '1px solid var(--bg-modifier-hover)', 
              padding: '4px 8px', 
              borderRadius: '4px', 
              cursor: 'pointer',
              transition: 'left 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
          }}
          title={sidebarCollapsed ? "Expand Sidebars" : "Collapse Sidebars"}
      >
          {sidebarCollapsed ? "☰" : "◀"}
      </button>

      {/* SERVER SIDEBAR */}
      {!sidebarCollapsed && (
          <div className="servers-sidebar">
              <div 
                 className={`server-icon ${!activeServerId ? 'active' : ''}`} onClick={() => setActiveServerId(null)}>
          <span style={{ fontSize: '1.2rem' }}>🏠</span>
        </div>
        
        <div style={{ width: '32px', height: '2px', backgroundColor: 'var(--bg-primary)', margin: '4px 0' }} />

        {servers.map((server) => (
          <div 
             key={server.id} 
             className={`server-icon ${activeServerId === server.id ? 'active' : ''}`}
             onClick={() => {
                setActiveServerId(server.id);
                const firstText = server.channels.find(c => c.channel_type === 'text');
                if (firstText) setActiveChannelId(firstText.id);
             }}
             title={server.name}
          >
            {server.icon_url ? (
                <img src={server.icon_url} alt={server.name} style={{ width: '100%', height: '100%', borderRadius: 'inherit' }} />
            ) : (
                <span style={{ fontWeight: 'bold' }}>{server.name.charAt(0).toUpperCase()}</span>
            )}
          </div>
        ))}

        <div 
           className="server-icon" 
           style={{ color: 'var(--green-success)', backgroundColor: 'var(--bg-primary)' }}
           title="Add a Server"
           onClick={() => {
               setServerAction('create');
               setShowServerModal(true);
           }}
        >
          +
        </div>
      </div>
      )}

      {/* INNER-LEFT and CENTER PANELS */}
      {!activeServerId ? (
          <HomePanel 
              token={token} 
              user={user} 
              activeChannelId={activeChannelId} 
              setActiveChannelId={setActiveChannelId}
              setShowSettings={setShowSettings}
              sidebarCollapsed={sidebarCollapsed}
          />
      ) : (
          <>
            {/* INNER-LEFT PANEL: Channel List */}
            {!sidebarCollapsed && (
                <div className="channel-panel">
                    <div className="channel-panel-header" style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>{activeServer ? activeServer.name : "Direct Messages"}</span>
          {activeServer && (
              <button 
                onClick={handleGenerateInvite} 
                style={{ background: 'none', border: 'none', color: 'var(--brand-color)', cursor: 'pointer', fontWeight: 'bold' }}
                title="Create Invite"
              >
                  +👥
              </button>
          )}
        </div>
        
        <div className="channel-list">
          {activeServer ? (
              <>
                 {/* PHASE 2: Group Channels by Category */}
                 {activeServer.categories.sort((a,b) => a.position - b.position).map(category => (
                     <div key={category.id} style={{ marginBottom: '16px' }}>
                         <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '8px', paddingLeft: '8px', textTransform: 'uppercase' }}>
                             {category.name}
                         </div>
                         {/* Render channels belonging to this category */}
                         {activeServer.channels.filter(c => c.category_id === category.id).sort((a,b) => a.position - b.position).map(channel => (
                             <div 
                                 key={channel.id} 
                                 className={`channel-item ${activeChannelId === channel.id ? 'active' : ''}`}
                                 onClick={() => setActiveChannelId(channel.id)}
                             >
                                 <span style={{ color: 'var(--text-muted)', marginRight: '6px' }}>
                                     {channel.channel_type === 'text' ? '#' : '🔊'}
                                 </span> 
                                 {channel.name}
                             </div>
                         ))}
                     </div>
                 ))}

                 {/* Render orphan channels (no category) */}
                 {activeServer.channels.filter(c => !c.category_id).map(channel => (
                     <div 
                         key={channel.id} 
                         className={`channel-item ${activeChannelId === channel.id ? 'active' : ''}`}
                         onClick={() => setActiveChannelId(channel.id)}
                     >
                         <span style={{ color: 'var(--text-muted)', marginRight: '6px' }}>#</span> {channel.name}
                     </div>
                 ))}
              </>
          ) : (
              <div style={{ padding: '16px', color: 'var(--text-muted)' }}>
                  Friends list coming in Phase 1 profile updates!
              </div>
          )}
        </div>

        {/* Current User Bar at Bottom of Channel Panel */}
        <div style={{ height: '52px', backgroundColor: 'var(--bg-tertiary)', display: 'flex', alignItems: 'center', padding: '0 8px', gap: '8px' }}>
             <div className="member-avatar">
                 <div className="status-dot status-online"></div>
             </div>
             <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                 <span style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--text-normal)' }}>{user.profile?.display_name || user.username}</span>
                 <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{user.profile?.status_text}</span>
             </div>
             <button onClick={() => setShowSettings(true)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px' }} title="User Settings">
                 ⚙️
             </button>
             <button onClick={handleLogout} style={{ background: 'none', border: 'none', color: 'var(--red-danger)', cursor: 'pointer', fontSize: '18px' }} title="Logout">
                 ⏏
             </button>
        </div>
      </div>
      )}

      {/* CENTER PANEL: Chat Area or Voice Room */}
      {activeServerId && activeChannelId ? (
          activeServer.channels.find(c => c.id === activeChannelId)?.channel_type === 'voice' ? (
              <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minWidth: 0 }}>
                  <VoiceRoom 
                      key={`voice-${activeChannelId}`}
                      channelId={activeChannelId} 
                      user={user} 
                      serverName={activeServer.name}
                      channelName={activeServer.channels.find(c => c.id === activeChannelId)?.name}
                  />
                  <div style={{ width: '350px', minWidth: '350px', borderLeft: '1px solid var(--bg-tertiary)', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)' }}>
                      <ChatRoom 
                          key={`chat-${activeChannelId}`}
                          channelId={activeChannelId} 
                          user={user} 
                          serverName={activeServer.name}
                          channelName={`${activeServer.channels.find(c => c.id === activeChannelId)?.name} (Text)`}
                      />
                  </div>
              </div>
          ) : (
              <ChatRoom 
                  key={`chat-${activeChannelId}`}
                  channelId={activeChannelId} 
                  user={user} 
                  serverName={activeServer.name}
                  channelName={activeServer.channels.find(c => c.id === activeChannelId)?.name}
              />
          )
      ) : (
          <div className="chat-area" style={{ justifyContent: 'center', alignItems: 'center' }}>
              <h2 style={{ color: 'var(--text-muted)' }}>Wumpus is waiting... Select a channel!</h2>
          </div>
      )}

      {/* RIGHT PANEL: Members List */}
      {activeServerId && activeChannelId && (
        <div className="members-panel">
            <div className="member-category">MEMBERS - {activeServer.members.length}</div>
            
            {activeServer.members.map(member => (
                <div key={member.id} className="member-item" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingRight: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                        <div className="member-avatar">
                            <div className="status-dot status-online"></div>
                        </div>
                        <div className="member-name">{member.user.profile?.display_name || member.user.username}</div>
                    </div>
                    {member.user.id !== user?.id && (
                        <button 
                            onClick={(e) => handleAddFriend(member.user.username, e)}
                            style={{ background: 'var(--green-success)', border: 'none', color: 'white', borderRadius: '4px', cursor: 'pointer', padding: '2px 6px', fontSize: '10px', fontWeight: 'bold' }}
                            title="Add Friend"
                        >
                            + Friend
                        </button>
                    )}
                </div>
            ))}
        </div>
      )}
          </>
      )}

      {/* --- MODALS --- */}
      
      {/* Create / Join Server Modal */}
      {showServerModal && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
              <div className="auth-card" style={{ maxWidth: '440px', backgroundColor: 'var(--bg-primary)' }}>
                  <h2 style={{ marginTop: 0 }}>{serverAction === 'create' ? 'Create a Server' : 'Join a Server'}</h2>
                  <p style={{ marginBottom: '16px' }}>
                      {serverAction === 'create' ? 'Your server is where you and your friends hang out.' : 'Enter an invite code to join an existing server.'}
                  </p>
                  
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                      <button className="discord-button" style={{ backgroundColor: serverAction === 'create' ? 'var(--brand-color)' : 'var(--bg-tertiary)' }} onClick={() => setServerAction('create')}>Create</button>
                      <button className="discord-button" style={{ backgroundColor: serverAction === 'join' ? 'var(--green-success)' : 'var(--bg-tertiary)' }} onClick={() => setServerAction('join')}>Join</button>
                  </div>

                  <form onSubmit={handleServerAction}>
                      <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                          {serverAction === 'create' ? 'Server Name' : 'Invite Code'}
                      </label>
                      <input 
                          type="text" 
                          className="discord-input" 
                          value={serverInput} 
                          onChange={(e) => setServerInput(e.target.value)}
                          placeholder={serverAction === 'create' ? "My Awesome Server" : "e.g. x7K2p"}
                          required 
                          autoFocus
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
                          <button type="button" className="discord-button" style={{ width: 'auto', backgroundColor: 'transparent', color: 'var(--text-normal)' }} onClick={() => setShowServerModal(false)}>Cancel</button>
                          <button type="submit" className="discord-button" style={{ width: 'auto' }}>{serverAction === 'create' ? 'Create' : 'Join Server'}</button>
                      </div>
                  </form>
              </div>
          </div>
      )}

      {/* Show Invite Modal */}
      {showInviteModal && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
              <div className="auth-card" style={{ maxWidth: '400px', backgroundColor: 'var(--bg-primary)' }}>
                  <h2 style={{ marginTop: 0 }}>Invite Friends</h2>
                  <p style={{ marginBottom: '16px' }}>Share this link with others to grant access to your server!</p>
                  
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <input type="text" className="discord-input" value={inviteCode} readOnly style={{ marginBottom: 0 }} />
                      <button className="discord-button" style={{ width: 'auto', backgroundColor: 'var(--green-success)' }} onClick={() => { navigator.clipboard.writeText(inviteCode); alert("Copied to clipboard!"); }}>Copy</button>
                  </div>

                  <button className="discord-button" style={{ marginTop: '24px', backgroundColor: 'var(--bg-tertiary)' }} onClick={() => setShowInviteModal(false)}>Close</button>
              </div>
          </div>
      )}

      {/* User Settings Modal */}
      {showSettings && (
          <UserSettings 
              user={user} 
              token={token} 
              onClose={() => setShowSettings(false)} 
              onUserUpdated={setUser} 
          />
      )}

    </div>
  );
};

export default AppLayout;
