import React, { useEffect, useState, useRef } from 'react';
import { getChannelMessages } from '../api';

/**
 * ChatRoom Component
 * This component is now rendered inside the AppLayout (Center Panel).
 * 
 * PHASE 1 CHANGES:
 * - We removed all RSA and AES encryption (E2EE) logic.
 * - Messages are now stored and fetched as plain text from the database.
 * - This allows new users joining a server to instantly read past messages (just like Discord)!
 */
const ChatRoom = ({ channelId, user, serverName, channelName }) => {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loadingMsg, setLoadingMsg] = useState('Loading chat history...');
  
  const ws = useRef(null);
  const messagesEndRef = useRef(null);

  // Auto-scroll to the bottom of the chat whenever a new message is added
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Main Effect: Fetch History and Connect WebSocket
  useEffect(() => {
    let isMounted = true;
    let localSocket = null;

    const init = async () => {
      const token = localStorage.getItem('token');
      if (!token) return;

      try {
        // 1. Fetch Plain Text Message History
        // Because we dropped E2EE, we can just GET the messages from the server directly
        const history = await getChannelMessages(token, channelId);
        if (isMounted) {
            setMessages(history);
            setLoadingMsg('');
        }

        // 2. Connect to the WebSocket for Real-Time Messages
        // We now connect to /ws/{channel_id} instead of room_id
        const wsProtocol = window.location.protocol === 'https:' || (process.env.REACT_APP_API_URL && process.env.REACT_APP_API_URL.startsWith('https:')) ? 'wss:' : 'ws:';
        const wsHost = process.env.REACT_APP_API_URL ? process.env.REACT_APP_API_URL.replace(/^https?:\/\//, '') : '127.0.0.1:8000';
        localSocket = new WebSocket(`${wsProtocol}//${wsHost}/channels/ws/${channelId}?token=${token}`);
        ws.current = localSocket;

        // 3. Listen for incoming WebSocket messages
        localSocket.onmessage = (event) => {
          const incomingMsg = JSON.parse(event.data);
          
          // Ignore the message if we sent it (to avoid showing it twice, since we add it locally first)
          // Actually, our new server broadcasts the saved DB message back to us, so we can just rely on the server broadcast!
          // BUT, to make it feel instantly snappy, we can do optimistic rendering. For now, let's just listen to the server broadcast.
          if (isMounted) {
             setMessages((prev) => [...prev, incomingMsg]);
          }
        };

      } catch (err) {
        console.error("Error loading chat room:", err);
      }
    };
    init();

    // Cleanup function: Close the WebSocket when we leave the channel
    return () => {
      isMounted = false;
      if (localSocket) {
          localSocket.close();
      } else if (ws.current) {
          ws.current.close();
      }
    };
  }, [channelId]); // Re-run this effect whenever channelId changes!

  // Handle sending a text message
  const handleSendText = (e) => {
    e.preventDefault();
    if (!inputText.trim() || !ws.current) return;
    
    // We send a simple JSON string to the WebSocket (NO MORE AES ENCRYPTION!)
    const payload = {
        message_type: 'text',
        content: inputText
    };
    
    ws.current.send(JSON.stringify(payload));
    setInputText('');
  };

  return (
    <div className="chat-area">
      {/* Top Chat Header */}
      <div className="chat-header">
        <span style={{ color: 'var(--text-muted)', fontSize: '1.2rem', marginRight: '8px' }}>#</span>
        {channelName} 
        <span style={{ color: 'var(--text-muted)', marginLeft: '12px', fontSize: '0.9rem', fontWeight: 'normal' }}>
            Welcome to {serverName}
        </span>
      </div>

      {/* Middle Message List */}
      <div className="message-list">
        {loadingMsg && <p style={{ color: 'var(--text-muted)' }}>{loadingMsg}</p>}
        {messages.length === 0 && !loadingMsg && (
            <div style={{ marginTop: 'auto', textAlign: 'center', color: 'var(--text-muted)' }}>
                <h2>Welcome to #{channelName}!</h2>
                <p>This is the start of the #{channelName} channel.</p>
            </div>
        )}

        {messages.map((msg, idx) => {
            // Check if the previous message was from the same person to group them (Discord style)
            const isSameSenderAsPrevious = idx > 0 && messages[idx - 1].sender?.id === msg.sender?.id;
            
            return (
              <div key={msg.id || idx} className="message-bubble" style={{ marginTop: isSameSenderAsPrevious ? '0px' : '16px' }}>
                
                {/* Avatar (Only show if not grouped with previous message) */}
                {isSameSenderAsPrevious ? (
                    <div style={{ width: '40px', flexShrink: 0 }}></div> // Placeholder for alignment
                ) : (
                    <div className="message-avatar"></div> // In Phase 2, we will put the actual avatar image here!
                )}

                <div className="message-content-wrapper">
                    {/* Header (Sender Name & Time - Only show if not grouped) */}
                    {!isSameSenderAsPrevious && (
                        <div style={{ display: 'flex', alignItems: 'baseline' }}>
                            <span className="message-sender">{msg.sender?.profile?.display_name || msg.sender?.username || "Unknown"}</span>
                            <span className="message-time">
                                {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                        </div>
                    )}
                    
                    {/* Message Content */}
                    <div className="message-text">
                        {msg.message_type === 'text' && msg.content}
                    </div>
                </div>
              </div>
            );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Input Area */}
      <div className="chat-input-wrapper">
        <form onSubmit={handleSendText} style={{ display: 'flex', position: 'relative' }}>
            <button type="button" style={{ position: 'absolute', left: '12px', top: '10px', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem' }}>
                +
            </button>
            <input
              type="text"
              className="chat-input"
              style={{ paddingLeft: '48px' }} // Make room for the + button
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`Message #${channelName}`}
            />
        </form>
      </div>

    </div>
  );
};

export default ChatRoom;
