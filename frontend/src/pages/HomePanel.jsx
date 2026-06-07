import React, { useState, useEffect } from 'react';
import ChatRoom from './ChatRoom';
import { toast } from 'react-hot-toast';

const API_URL = process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000';

const HomePanel = ({ token, user, setActiveChannelId, activeChannelId, setShowSettings, sidebarCollapsed }) => {
    const [friends, setFriends] = useState([]);
    const [dms, setDms] = useState([]);
    const [addFriendInput, setAddFriendInput] = useState('');
    const [activeTab, setActiveTab] = useState('online'); // 'online', 'all', 'pending', 'add_friend'

    useEffect(() => {
        fetchFriends();
        fetchDMs();
    }, []);

    const fetchFriends = async () => {
        try {
            const res = await fetch(`${API_URL}/friends?token=${token}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) setFriends(await res.json());
        } catch (e) {
            console.error(e);
        }
    };

    const fetchDMs = async () => {
        try {
            const res = await fetch(`${API_URL}/friends/dms?token=${token}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) setDms(await res.json());
        } catch (e) {
            console.error(e);
        }
    };

    const handleAddFriend = async (e) => {
        e.preventDefault();
        try {
            const res = await fetch(`${API_URL}/friends/request?username=${addFriendInput}&token=${token}`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                toast.success("Friend request sent!");
                setAddFriendInput('');
                fetchFriends();
            } else {
                const err = await res.json();
                toast.error(err.detail || "Failed to send request");
            }
        } catch (e) {
            toast.error(e.message);
        }
    };

    const handleAcceptFriend = async (friendId) => {
        try {
            const res = await fetch(`${API_URL}/friends/accept/${friendId}?token=${token}`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                fetchFriends();
                fetchDMs();
            }
        } catch (e) {
            console.error(e);
        }
    };

    // If a DM channel is selected, show the ChatRoom instead of the Friends list
    if (activeChannelId) {
        const activeDm = dms.find(d => d.id === activeChannelId);
        if (activeDm) {
            const otherUser = activeDm.dm_members.find(m => m.user.id !== user.id)?.user;
            return (
                <div style={{ display: 'flex', width: '100%', height: '100%' }}>
                    {/* Inner left panel for DMs */}
                    {!sidebarCollapsed && (
                        <div className="channel-panel" style={{ width: '240px' }}>
                            <div className="channel-panel-header">Direct Messages</div>
                            <div className="channel-list">
                                {dms.map(dm => {
                                    const peer = dm.dm_members.find(m => m.user.id !== user.id)?.user;
                                    return (
                                        <div 
                                            key={dm.id} 
                                            className={`channel-item ${activeChannelId === dm.id ? 'active' : ''}`}
                                            onClick={() => setActiveChannelId(dm.id)}
                                            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                                        >
                                            <div className="member-avatar" style={{ width: '32px', height: '32px' }} />
                                            {peer ? (peer.profile?.display_name || peer.username) : "Unknown"}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )}
                    {/* Center Chat Area */}
                    <ChatRoom 
                        channelId={activeChannelId}
                        user={user}
                        serverName="Direct Messages"
                        channelName={otherUser ? (otherUser.profile?.display_name || otherUser.username) : "Unknown"}
                    />
                </div>
            );
        }
    }

    return (
        <div style={{ display: 'flex', width: '100%', height: '100%' }}>
            {/* Inner Left Panel for Friends / DMs List */}
            {!sidebarCollapsed && (
                <div className="channel-panel" style={{ width: '240px' }}>
                    <div className="channel-panel-header" style={{ borderBottom: '1px solid var(--bg-tertiary)' }}>
                        <button className="discord-button" style={{ backgroundColor: 'transparent', color: 'var(--text-normal)', textAlign: 'left', padding: '8px' }} onClick={() => setActiveChannelId(null)}>
                            👋 Friends
                        </button>
                    </div>
                    
                    <div className="channel-list">
                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '8px', paddingLeft: '8px', marginTop: '16px' }}>
                            DIRECT MESSAGES
                        </div>
                        {dms.length === 0 ? (
                            <div style={{ padding: '8px', color: 'var(--text-muted)', fontSize: '13px', textAlign: 'center', marginTop: '20px' }}>
                                <div style={{ fontSize: '24px', marginBottom: '8px' }}>💬</div>
                                No DMs yet.<br/>Start a conversation!
                            </div>
                        ) : (
                            dms.map(dm => {
                                const otherUser = dm.dm_members.find(m => m.user.id !== user.id)?.user;
                                return (
                                    <div 
                                        key={dm.id} 
                                        className="channel-item"
                                        onClick={() => setActiveChannelId(dm.id)}
                                        style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                                    >
                                        <div className="member-avatar" style={{ width: '32px', height: '32px' }} />
                                        {otherUser ? (otherUser.profile?.display_name || otherUser.username) : "Unknown"}
                                    </div>
                                )
                            })
                        )}
                    </div>

                    <div style={{ height: '52px', backgroundColor: 'var(--bg-tertiary)', display: 'flex', alignItems: 'center', padding: '0 8px', gap: '8px' }}>
                        <div className="member-avatar"><div className="status-dot status-online"></div></div>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--text-normal)' }}>{user.profile?.display_name || user.username}</span>
                        </div>
                        <button onClick={() => setShowSettings(true)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px' }} title="User Settings">
                            ⚙️
                        </button>
                    </div>
                </div>
            )}

            {/* Center Area (Friends List) */}
            <div className="chat-area" style={{ backgroundColor: 'var(--bg-primary)' }}>
                {/* Top Nav */}
                <div className="chat-header" style={{ gap: '16px' }}>
                    <span style={{ color: 'var(--text-normal)', fontWeight: 'bold', marginRight: '16px' }}>👋 Friends</span>
                    <span style={{ width: '1px', height: '24px', backgroundColor: 'var(--bg-tertiary)' }} />
                    <button style={{ background: 'none', border: 'none', color: activeTab === 'online' ? 'var(--text-normal)' : 'var(--text-muted)', cursor: 'pointer', fontWeight: activeTab === 'online' ? 'bold' : 'normal' }} onClick={() => setActiveTab('online')}>Online</button>
                    <button style={{ background: 'none', border: 'none', color: activeTab === 'all' ? 'var(--text-normal)' : 'var(--text-muted)', cursor: 'pointer', fontWeight: activeTab === 'all' ? 'bold' : 'normal' }} onClick={() => setActiveTab('all')}>All</button>
                    <button style={{ background: 'none', border: 'none', color: activeTab === 'pending' ? 'var(--text-normal)' : 'var(--text-muted)', cursor: 'pointer', fontWeight: activeTab === 'pending' ? 'bold' : 'normal' }} onClick={() => setActiveTab('pending')}>Pending</button>
                    <button style={{ background: 'var(--green-success)', border: 'none', color: 'white', cursor: 'pointer', fontWeight: 'bold', padding: '4px 8px', borderRadius: '4px', marginLeft: 'auto' }} onClick={() => setActiveTab('add_friend')}>Add Friend</button>
                </div>

                <div style={{ padding: '24px', flex: 1, overflowY: 'auto' }}>
                    {activeTab === 'add_friend' && (
                        <div>
                            <h2 style={{ marginTop: 0, color: 'var(--header-primary)', fontSize: '16px' }}>ADD FRIEND</h2>
                            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '16px' }}>You can add a friend with their Discord Username.</p>
                            <form onSubmit={handleAddFriend} style={{ display: 'flex', gap: '16px', backgroundColor: 'var(--bg-tertiary)', padding: '16px', borderRadius: '8px', border: '1px solid rgba(0,0,0,0.2)' }}>
                                <input 
                                    type="text" 
                                    className="discord-input" 
                                    style={{ flex: 1, marginBottom: 0, border: 'none', backgroundColor: 'transparent' }} 
                                    placeholder="You can add a friend with their Discord Username."
                                    value={addFriendInput}
                                    onChange={e => setAddFriendInput(e.target.value)}
                                />
                                <button type="submit" className="discord-button" style={{ width: 'auto' }}>Send Friend Request</button>
                            </form>
                        </div>
                    )}

                    {activeTab === 'pending' && (
                        <div>
                            <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '16px' }}>PENDING — {friends.filter(f => f.status === 'pending').length}</div>
                            {friends.filter(f => f.status === 'pending').length === 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '300px', color: 'var(--text-muted)' }}>
                                    <div style={{ fontSize: '64px', opacity: 0.5, marginBottom: '16px' }}>📮</div>
                                    <div style={{ fontSize: '16px' }}>There are no pending friend requests. Here's Wumpus for now.</div>
                                </div>
                            ) : (
                                friends.filter(f => f.status === 'pending').map(f => (
                                    <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderTop: '1px solid var(--bg-tertiary)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <div className="member-avatar" style={{ width: '40px', height: '40px' }} />
                                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                <span style={{ color: 'var(--text-normal)', fontWeight: 'bold' }}>{f.friend.profile?.display_name || f.friend.username}</span>
                                                <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>Incoming Friend Request</span>
                                            </div>
                                        </div>
                                        {f.friend_id !== user.id && ( // If it's an incoming request
                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                <button className="server-icon" style={{ width: '36px', height: '36px', backgroundColor: 'var(--bg-secondary)', color: 'var(--green-success)' }} onClick={() => handleAcceptFriend(f.friend.id)}>✓</button>
                                                <button className="server-icon" style={{ width: '36px', height: '36px', backgroundColor: 'var(--bg-secondary)', color: 'var(--red-danger)' }}>✕</button>
                                            </div>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {(activeTab === 'all' || activeTab === 'online') && (
                        <div>
                            <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '16px' }}>{activeTab.toUpperCase()} — {friends.filter(f => f.status === 'accepted').length}</div>
                            {friends.filter(f => f.status === 'accepted').length === 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '300px', color: 'var(--text-muted)' }}>
                                    <div style={{ fontSize: '64px', opacity: 0.5, marginBottom: '16px' }}>👻</div>
                                    <div style={{ fontSize: '16px' }}>No one's around to play with Wumpus.</div>
                                </div>
                            ) : (
                                friends.filter(f => f.status === 'accepted').map(f => (
                                    <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderTop: '1px solid var(--bg-tertiary)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <div className="member-avatar" style={{ width: '40px', height: '40px' }}>
                                                <div className="status-dot status-online"></div>
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                <span style={{ color: 'var(--text-normal)', fontWeight: 'bold' }}>{f.friend.profile?.display_name || f.friend.username}</span>
                                                <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>Online</span>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            <button 
                                                className="server-icon" 
                                                style={{ width: '36px', height: '36px', backgroundColor: 'var(--bg-secondary)', color: 'var(--text-normal)' }}
                                                onClick={() => {
                                                    const dm = dms.find(d => d.dm_members.some(m => m.user.id === f.friend.id));
                                                    if(dm) setActiveChannelId(dm.id);
                                                }}
                                                title="Message"
                                            >
                                                💬
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default HomePanel;
