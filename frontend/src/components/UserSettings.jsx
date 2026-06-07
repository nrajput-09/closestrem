import React, { useState } from 'react';
import { toast } from 'react-hot-toast';

const API_URL = 'http://127.0.0.1:8000';

const UserSettings = ({ user, token, onClose, onUserUpdated }) => {
    const [activeTab, setActiveTab] = useState('account');
    
    // Account State
    const [username, setUsername] = useState(user.username);
    const [displayName, setDisplayName] = useState(user.profile?.display_name || '');
    const [email, setEmail] = useState(user.email);
    
    // Password State
    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    
    // Theme State
    const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');

    const handleUpdateProfile = async (e) => {
        e.preventDefault();
        try {
            const res = await fetch(`${API_URL}/users/me`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    username: username,
                    display_name: displayName,
                    email: email
                })
            });
            if (res.ok) {
                const updatedUser = await res.json();
                onUserUpdated(updatedUser);
                toast.success("Profile updated successfully!");
            } else {
                const err = await res.json();
                toast.error(err.detail || "Failed to update profile");
            }
        } catch (e) {
            toast.error(e.message);
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        try {
            const res = await fetch(`${API_URL}/users/me/password`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    old_password: oldPassword,
                    new_password: newPassword
                })
            });
            if (res.ok) {
                toast.success("Password changed successfully!");
                setOldPassword('');
                setNewPassword('');
            } else {
                const err = await res.json();
                toast.error(err.detail || "Failed to change password");
            }
        } catch (e) {
            toast.error(e.message);
        }
    };

    const handleThemeChange = (newTheme) => {
        setTheme(newTheme);
        localStorage.setItem('theme', newTheme);
        document.body.setAttribute('data-theme', newTheme);
    };

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'var(--bg-primary)',
            zIndex: 9999, display: 'flex', color: 'var(--text-normal)'
        }}>
            {/* Sidebar */}
            <div style={{ width: '280px', backgroundColor: 'var(--bg-secondary)', padding: '60px 20px 20px 0', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                <div style={{ width: '192px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '8px', paddingLeft: '10px' }}>USER SETTINGS</div>
                    <div 
                        onClick={() => setActiveTab('account')}
                        style={{ padding: '10px', borderRadius: '4px', cursor: 'pointer', backgroundColor: activeTab === 'account' ? 'var(--bg-tertiary)' : 'transparent', color: activeTab === 'account' ? 'var(--text-normal)' : 'var(--text-muted)', fontWeight: activeTab === 'account' ? 'bold' : 'normal', marginBottom: '4px' }}
                    >
                        My Account
                    </div>
                    <div 
                        onClick={() => setActiveTab('appearance')}
                        style={{ padding: '10px', borderRadius: '4px', cursor: 'pointer', backgroundColor: activeTab === 'appearance' ? 'var(--bg-tertiary)' : 'transparent', color: activeTab === 'appearance' ? 'var(--text-normal)' : 'var(--text-muted)', fontWeight: activeTab === 'appearance' ? 'bold' : 'normal', marginBottom: '4px' }}
                    >
                        Appearance
                    </div>
                </div>
            </div>

            {/* Main Content Area */}
            <div style={{ flex: 1, padding: '60px 40px', overflowY: 'auto', position: 'relative' }}>
                {/* Close Button */}
                <div style={{ position: 'absolute', top: '60px', right: '40px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', color: 'var(--text-muted)' }} onClick={onClose}>
                    <div style={{ width: '36px', height: '36px', border: '2px solid var(--text-muted)', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '20px', marginBottom: '8px' }}>
                        ✕
                    </div>
                    <span style={{ fontSize: '12px', fontWeight: 'bold' }}>ESC</span>
                </div>

                <div style={{ maxWidth: '600px' }}>
                    {activeTab === 'account' && (
                        <div>
                            <h2 style={{ color: 'var(--header-primary)', marginTop: 0, marginBottom: '24px' }}>My Account</h2>
                            
                            {/* Profile Info */}
                            <div style={{ backgroundColor: 'var(--bg-secondary)', borderRadius: '8px', padding: '24px', marginBottom: '40px' }}>
                                <form onSubmit={handleUpdateProfile}>
                                    <div style={{ marginBottom: '16px' }}>
                                        <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Username</label>
                                        <input type="text" className="discord-input" value={username} onChange={e => setUsername(e.target.value)} />
                                    </div>
                                    <div style={{ marginBottom: '16px' }}>
                                        <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Display Name</label>
                                        <input type="text" className="discord-input" value={displayName} onChange={e => setDisplayName(e.target.value)} />
                                    </div>
                                    <div style={{ marginBottom: '24px' }}>
                                        <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Email</label>
                                        <input type="email" className="discord-input" value={email} onChange={e => setEmail(e.target.value)} />
                                    </div>
                                    <button type="submit" className="discord-button" style={{ width: 'auto' }}>Save Changes</button>
                                </form>
                            </div>

                            {/* Password Reset */}
                            <h2 style={{ color: 'var(--header-primary)', fontSize: '16px', marginBottom: '16px', borderBottom: '1px solid var(--bg-secondary)', paddingBottom: '8px' }}>Password and Authentication</h2>
                            <form onSubmit={handleChangePassword}>
                                <div style={{ marginBottom: '16px' }}>
                                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Current Password</label>
                                    <input type="password" className="discord-input" value={oldPassword} onChange={e => setOldPassword(e.target.value)} required />
                                </div>
                                <div style={{ marginBottom: '24px' }}>
                                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase' }}>New Password</label>
                                    <input type="password" className="discord-input" value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
                                </div>
                                <button type="submit" className="discord-button" style={{ width: 'auto', backgroundColor: 'var(--brand-color)' }}>Update Password</button>
                            </form>
                        </div>
                    )}

                    {activeTab === 'appearance' && (
                        <div>
                            <h2 style={{ color: 'var(--header-primary)', marginTop: 0, marginBottom: '24px' }}>Appearance</h2>
                            
                            <h3 style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '16px' }}>Theme</h3>
                            
                            <div style={{ display: 'flex', gap: '16px' }}>
                                {/* Dark Theme Card */}
                                <div 
                                    onClick={() => handleThemeChange('dark')}
                                    style={{ flex: 1, backgroundColor: '#36393f', borderRadius: '8px', padding: '16px', cursor: 'pointer', border: theme === 'dark' ? '2px solid var(--brand-color)' : '2px solid transparent' }}
                                >
                                    <div style={{ width: '100%', height: '80px', backgroundColor: '#2f3136', borderRadius: '4px', marginBottom: '8px' }} />
                                    <div style={{ textAlign: 'center', color: '#dcddde', fontWeight: 'bold' }}>Dark</div>
                                </div>

                                {/* Light Theme Card */}
                                <div 
                                    onClick={() => handleThemeChange('light')}
                                    style={{ flex: 1, backgroundColor: '#ffffff', borderRadius: '8px', padding: '16px', cursor: 'pointer', border: theme === 'light' ? '2px solid var(--brand-color)' : '2px solid #e3e5e8' }}
                                >
                                    <div style={{ width: '100%', height: '80px', backgroundColor: '#f2f3f5', borderRadius: '4px', marginBottom: '8px' }} />
                                    <div style={{ textAlign: 'center', color: '#2e3338', fontWeight: 'bold' }}>Light</div>
                                </div>

                                {/* AMOLED Theme Card */}
                                <div 
                                    onClick={() => handleThemeChange('amoled')}
                                    style={{ flex: 1, backgroundColor: '#000000', borderRadius: '8px', padding: '16px', cursor: 'pointer', border: theme === 'amoled' ? '2px solid var(--brand-color)' : '2px solid #222' }}
                                >
                                    <div style={{ width: '100%', height: '80px', backgroundColor: '#111111', borderRadius: '4px', marginBottom: '8px' }} />
                                    <div style={{ textAlign: 'center', color: '#ffffff', fontWeight: 'bold' }}>AMOLED</div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default UserSettings;
