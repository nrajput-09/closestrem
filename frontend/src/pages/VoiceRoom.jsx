import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';

const wsProtocol = window.location.protocol === 'https:' || (process.env.REACT_APP_API_URL && process.env.REACT_APP_API_URL.startsWith('https:')) ? 'wss:' : 'ws:';
const wsHost = process.env.REACT_APP_API_URL ? process.env.REACT_APP_API_URL.replace(/^https?:\/\//, '') : '127.0.0.1:8000';
const WS_URL = `${wsProtocol}//${wsHost}`;

const VoiceRoom = ({ channelId, user, serverName, channelName }) => {
    const [localStream, setLocalStream] = useState(null);
    const localStreamRef = useRef(null);
    const [localScreenStream, setLocalScreenStream] = useState(null);
    const localScreenStreamRef = useRef(null);
    const [peers, setPeers] = useState({}); // peerId -> [stream1, stream2, ...]
    const [isScreenSharing, setIsScreenSharing] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [isVideoOff, setIsVideoOff] = useState(false);
    
    // Watch Party State
    const [watchPartyUrl, setWatchPartyUrl] = useState('');
    const [isWatchPartyActive, setIsWatchPartyActive] = useState(false);
    
    // Theater Mode State
    const [focusedStreamId, setFocusedStreamId] = useState(null);
    
    const ws = useRef(null);
    const peerConnections = useRef({}); // peerId -> RTCPeerConnection
    const clientId = useRef(Math.random().toString(36).substring(2, 15));
    const peerUsernames = useRef({}); // peerId -> username
    const localVideoRef = useRef(null);
    const syncVideoRef = useRef(null);

    const configuration = {
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    };

    useEffect(() => {
        const initWebRTC = async () => {
            let stream = null;
            try {
                stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
                setLocalStream(stream);
                localStreamRef.current = stream;
                if (localVideoRef.current) localVideoRef.current.srcObject = stream;
            } catch (err) {
                console.error("Failed to start media devices", err);
            }

            // Connect Signaling WebSocket
            const token = localStorage.getItem('token');
            ws.current = new WebSocket(`${WS_URL}/voice/ws/${channelId}`);
            
            ws.current.onopen = () => {
                // Send a broadcast that we joined
                ws.current.send(JSON.stringify({ type: 'join', sender: clientId.current, username: user.username }));
            };

            ws.current.onmessage = async (event) => {
                const message = JSON.parse(event.data);
                const { type, sender, username, sdp, candidate } = message;

                // Sync-Streaming Events (Phase 5)
                if (['sync-play', 'sync-pause', 'sync-seek', 'sync-start', 'sync-stop'].includes(type)) {
                    handleSyncEvent(message);
                    return;
                }

                if (sender === clientId.current) return; // Ignore our own messages
                if (username) peerUsernames.current[sender] = username;

                if (type === 'join') {
                    if (peerConnections.current[sender]) return; // Already connected
                    // Someone joined, we should create an offer and send it to them
                    const pc = createPeerConnection(sender);
                    const offer = await pc.createOffer();
                    await pc.setLocalDescription(offer);
                    ws.current.send(JSON.stringify({ type: 'offer', sdp: pc.localDescription, target: sender, sender: clientId.current, username: user.username }));
                } 
                else if (type === 'offer' && message.target === clientId.current) {
                    let pc = peerConnections.current[sender];
                    if (pc && pc.isNegotiating) {
                        console.warn("Already negotiating with", sender);
                        return;
                    }
                    if (!pc) {
                        pc = createPeerConnection(sender);
                    }
                    pc.isNegotiating = true;
                    
                    try {
                        if (pc.signalingState !== 'stable') {
                            pc.isNegotiating = false;
                            return; // Ignore duplicate or glare offers
                        }

                        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
                        
                        if (pc.queuedCandidates) {
                            for (let c of pc.queuedCandidates) {
                                await pc.addIceCandidate(new RTCIceCandidate(c)).catch(console.error);
                            }
                            pc.queuedCandidates = [];
                        }

                        const answer = await pc.createAnswer();
                        await pc.setLocalDescription(answer);
                        ws.current.send(JSON.stringify({ type: 'answer', sdp: pc.localDescription, target: sender, sender: clientId.current, username: user.username }));
                    } catch (e) {
                        console.error("Offer processing error", e);
                    } finally {
                        pc.isNegotiating = false;
                    }
                } 
                else if (type === 'answer' && message.target === clientId.current) {
                    const pc = peerConnections.current[sender];
                    if (!pc || pc.isNegotiating) return;
                    pc.isNegotiating = true;
                    try {
                        if (pc.signalingState === 'have-local-offer') {
                            await pc.setRemoteDescription(new RTCSessionDescription(sdp));
                            
                            if (pc.queuedCandidates) {
                                for (let c of pc.queuedCandidates) {
                                    await pc.addIceCandidate(new RTCIceCandidate(c)).catch(console.error);
                                }
                                pc.queuedCandidates = [];
                            }
                        }
                    } catch (e) {
                        console.warn("Failed to set answer SDP (likely duplicate)", e);
                    } finally {
                        pc.isNegotiating = false;
                    }
                } 
                else if (type === 'ice-candidate' && message.target === clientId.current) {
                    const pc = peerConnections.current[sender];
                    if (pc) {
                        if (pc.remoteDescription) {
                            try {
                                await pc.addIceCandidate(new RTCIceCandidate(candidate));
                            } catch (e) {
                                console.error("Error adding ice candidate", e);
                            }
                        } else {
                            if (!pc.queuedCandidates) pc.queuedCandidates = [];
                            pc.queuedCandidates.push(candidate);
                        }
                    }
                } 
                else if (type === 'peer-left') {
                    // Cleanup
                    if (peerConnections.current[sender]) {
                        peerConnections.current[sender].close();
                        delete peerConnections.current[sender];
                    }
                    setPeers(prev => {
                        const newPeers = { ...prev };
                        delete newPeers[sender];
                        return newPeers;
                    });
                }
            };
        };

        initWebRTC();

        return () => {
            if (localStream) localStream.getTracks().forEach(t => t.stop());
            if (ws.current) ws.current.close();
            const pcs = peerConnections.current;
            Object.values(pcs).forEach(pc => pc.close());
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [channelId]);

    const renegotiateAll = async () => {
        for (const [peerId, pc] of Object.entries(peerConnections.current)) {
            try {
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                ws.current.send(JSON.stringify({ type: 'offer', sdp: pc.localDescription, target: peerId, sender: clientId.current, username: user.username }));
            } catch (err) {
                console.error("Renegotiation failed for", peerId, err);
            }
        }
    };

    const createPeerConnection = (peerId) => {
        const pc = new RTCPeerConnection(configuration);
        peerConnections.current[peerId] = pc;
        pc.queuedCandidates = [];

        const currentStream = localStreamRef.current;
        if (currentStream && currentStream.getTracks().length > 0) {
            currentStream.getTracks().forEach(track => {
                pc.addTrack(track, currentStream);
            });
        } else {
            pc.addTransceiver('audio', { direction: 'recvonly' });
            pc.addTransceiver('video', { direction: 'recvonly' });
        }

        const currentScreenStream = localScreenStreamRef.current;
        if (currentScreenStream) {
            currentScreenStream.getTracks().forEach(track => {
                pc.addTrack(track, currentScreenStream);
            });
        }

        pc.onicecandidate = (event) => {
            if (event.candidate) {
                ws.current.send(JSON.stringify({ type: 'ice-candidate', candidate: event.candidate, target: peerId, sender: clientId.current, username: user.username }));
            }
        };

        pc.ontrack = (event) => {
            setPeers(prev => {
                const existingStreams = prev[peerId] || [];
                const stream = event.streams && event.streams[0] ? event.streams[0] : new MediaStream([event.track]);
                
                if (!existingStreams.find(s => s.id === stream.id)) {
                    return { ...prev, [peerId]: [...existingStreams, stream] };
                } else {
                    const updatedStreams = existingStreams.map(s => s.id === stream.id ? new MediaStream(stream.getTracks()) : s);
                    return { ...prev, [peerId]: updatedStreams };
                }
            });
        };

        return pc;
    };

    const toggleMute = () => {
        if (localStream) {
            localStream.getAudioTracks().forEach(t => t.enabled = !t.enabled);
            setIsMuted(!isMuted);
        }
    };

    const toggleVideo = () => {
        if (localStream) {
            localStream.getVideoTracks().forEach(t => t.enabled = !t.enabled);
            setIsVideoOff(!isVideoOff);
        }
    };

    const toggleScreenShare = async () => {
        if (isScreenSharing) {
            // Stop sharing
            const currentScreenStream = localScreenStreamRef.current;
            if (currentScreenStream) {
                currentScreenStream.getTracks().forEach(t => t.stop());
                Object.values(peerConnections.current).forEach(pc => {
                    const senders = pc.getSenders().filter(s => s.track && currentScreenStream.getTracks().includes(s.track));
                    senders.forEach(s => pc.removeTrack(s));
                });
            }
            setLocalScreenStream(null);
            localScreenStreamRef.current = null;
            setIsScreenSharing(false);
            renegotiateAll();
        } else {
            // Share screen
            try {
                const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
                setLocalScreenStream(stream);
                localScreenStreamRef.current = stream;
                
                stream.getVideoTracks()[0].onended = () => {
                    Object.values(peerConnections.current).forEach(pc => {
                        const senders = pc.getSenders().filter(s => s.track && stream.getTracks().includes(s.track));
                        senders.forEach(s => pc.removeTrack(s));
                    });
                    setLocalScreenStream(null);
                    localScreenStreamRef.current = null;
                    setIsScreenSharing(false);
                    renegotiateAll();
                };

                Object.values(peerConnections.current).forEach(pc => {
                    pc.addTrack(stream.getVideoTracks()[0], stream);
                });
                
                setIsScreenSharing(true);
                renegotiateAll();
            } catch (err) {
                console.error("Failed to start screen share", err);
                toast.error("Screen sharing permission denied or unavailable.");
            }
        }
    };



    const toggleFullscreen = (streamId) => {
        if (focusedStreamId === streamId) {
            setFocusedStreamId(null);
            if (document.fullscreenElement) {
                document.exitFullscreen().catch(e => console.error(e));
            }
        } else {
            setFocusedStreamId(streamId);
            const wrapper = document.getElementById('voice-chat-wrapper');
            if (wrapper && !document.fullscreenElement) {
                wrapper.requestFullscreen().catch(err => console.error(err));
            }
        }
    };

    const togglePiP = async (videoElement) => {
        if (document.pictureInPictureElement) {
            await document.exitPictureInPicture();
        } else if (videoElement) {
            await videoElement.requestPictureInPicture();
        }
    };

    // --- PHASE 5: MOVIE VAULT SYNC STREAMING ---
    const handleSyncEvent = (msg) => {
        if (!syncVideoRef.current) return;
        
        if (msg.type === 'sync-start') {
            setWatchPartyUrl(msg.url);
            setIsWatchPartyActive(true);
        } else if (msg.type === 'sync-stop') {
            setIsWatchPartyActive(false);
        } else if (msg.type === 'sync-play') {
            syncVideoRef.current.currentTime = msg.time;
            syncVideoRef.current.play();
        } else if (msg.type === 'sync-pause') {
            syncVideoRef.current.currentTime = msg.time;
            syncVideoRef.current.pause();
        } else if (msg.type === 'sync-seek') {
            syncVideoRef.current.currentTime = msg.time;
        }
    };

    const broadcastSync = (type, time=null, url=null) => {
        ws.current.send(JSON.stringify({ type, time, url, sender: clientId.current, username: user.username }));
    };

    const startWatchParty = () => {
        const url = prompt("Enter a video URL for the Watch Party (e.g. mp4 link):", "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4");
        if (url) {
            setWatchPartyUrl(url);
            setIsWatchPartyActive(true);
            broadcastSync('sync-start', null, url);
        }
    };

    const stopWatchParty = () => {
        setIsWatchPartyActive(false);
        broadcastSync('sync-stop');
    };

    return (
        <div className="chat-area" style={{ backgroundColor: '#000', display: 'flex', flexDirection: 'column' }}>
            <div className="chat-header" style={{ borderBottom: '1px solid #333' }}>
                <span style={{ color: 'var(--green-success)', fontSize: '1.2rem', marginRight: '8px' }}>🔊</span>
                {channelName}
                <span style={{ marginLeft: 'auto', fontSize: '12px', color: 'var(--text-muted)' }}>Connected (RTC Mesh)</span>
            </div>

            {/* Video Grid */}
            <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: '16px', padding: '16px', overflowY: 'auto', justifyContent: 'center', alignItems: focusedStreamId ? 'flex-end' : 'center', position: 'relative' }}>
                
                {/* Watch Party Sync Video (Phase 5) */}
                {isWatchPartyActive && (
                    <div 
                        style={{ width: '100%', height: '60vh', backgroundColor: '#111', borderRadius: '8px', overflow: 'hidden', position: 'relative', cursor: 'pointer' }}
                        onDoubleClick={toggleFullscreen}
                        title="Double-click to toggle fullscreen"
                    >
                        <video 
                            ref={syncVideoRef}
                            src={watchPartyUrl} 
                            style={{ width: '100%', height: '100%' }} 
                            controls
                            onPlay={() => broadcastSync('sync-play', syncVideoRef.current.currentTime)}
                            onPause={() => broadcastSync('sync-pause', syncVideoRef.current.currentTime)}
                            onSeeked={() => broadcastSync('sync-seek', syncVideoRef.current.currentTime)}
                        />
                        <button onClick={stopWatchParty} style={{ position: 'absolute', top: 10, right: 10, background: 'var(--red-danger)', color: 'white', border: 'none', padding: '8px', borderRadius: '4px', cursor: 'pointer' }}>Close Party</button>
                    </div>
                )}

                {/* Local Video */}
                <div 
                    style={focusedStreamId === 'local' 
                        ? { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: '#000', zIndex: 10, cursor: 'pointer' }
                        : { width: focusedStreamId ? '150px' : '300px', height: focusedStreamId ? '100px' : '200px', backgroundColor: '#222', borderRadius: '8px', position: 'relative', overflow: 'hidden', cursor: 'pointer', zIndex: 11, border: focusedStreamId ? '2px solid rgba(255,255,255,0.2)' : 'none' }
                    }
                    onDoubleClick={() => toggleFullscreen('local')}
                    title="Double-click to toggle fullscreen"
                >
                    <video ref={localVideoRef} autoPlay muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: isScreenSharing ? 'none' : 'scaleX(-1)' }} />
                    <div style={{ position: 'absolute', bottom: 8, left: 8, color: 'white', backgroundColor: 'rgba(0,0,0,0.5)', padding: '2px 6px', borderRadius: '4px', fontSize: '12px' }}>You</div>
                </div>

                {/* Local Screen Share */}
                {isScreenSharing && localScreenStream && (
                    <div 
                        style={focusedStreamId === 'local-screen' 
                            ? { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: '#000', zIndex: 10, cursor: 'pointer' }
                            : { width: focusedStreamId ? '150px' : '300px', height: focusedStreamId ? '100px' : '200px', backgroundColor: '#222', borderRadius: '8px', position: 'relative', overflow: 'hidden', cursor: 'pointer', zIndex: 11, border: focusedStreamId ? '2px solid rgba(255,255,255,0.2)' : 'none' }
                        }
                        onDoubleClick={() => toggleFullscreen('local-screen')}
                        title="Double-click to toggle fullscreen"
                    >
                        <video autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover' }} ref={el => { if (el) el.srcObject = localScreenStream }} />
                        <div style={{ position: 'absolute', bottom: 8, left: 8, color: 'white', backgroundColor: 'rgba(0,0,0,0.5)', padding: '2px 6px', borderRadius: '4px', fontSize: '12px' }}>Your Screen</div>
                        
                        {/* PiP Button */}
                        <button 
                            onClick={(e) => { e.stopPropagation(); togglePiP(e.currentTarget.previousElementSibling.previousElementSibling); }} 
                            style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.6)', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 8px', cursor: 'pointer', fontSize: '12px' }}
                            title="Pop Out Window (Picture-in-Picture)"
                        >
                            ↗️ Pop Out
                        </button>
                    </div>
                )}

                {/* Remote Videos */}
                {Object.entries(peers).map(([peerId, streams]) => (
                    streams.map((stream, idx) => {
                        const streamId = `${peerId}-${stream.id}`;
                        return (
                            <div 
                                key={streamId} 
                                style={focusedStreamId === streamId 
                                    ? { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: '#000', zIndex: 10, cursor: 'pointer' }
                                    : { width: focusedStreamId ? '150px' : '300px', height: focusedStreamId ? '100px' : '200px', backgroundColor: '#222', borderRadius: '8px', position: 'relative', overflow: 'hidden', cursor: 'pointer', zIndex: 11, border: focusedStreamId ? '2px solid rgba(255,255,255,0.2)' : 'none' }
                                }
                                onDoubleClick={() => toggleFullscreen(streamId)}
                                title="Double-click to toggle fullscreen"
                            >
                                <video autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover' }} ref={el => { if (el) el.srcObject = stream }} />
                                <div style={{ position: 'absolute', bottom: 8, left: 8, color: 'white', backgroundColor: 'rgba(0,0,0,0.5)', padding: '2px 6px', borderRadius: '4px', fontSize: '12px' }}>
                                    {peerUsernames.current[peerId] || peerId} {idx > 0 ? "(Screen)" : ""}
                                </div>
                                
                                {/* If it's a screenshare (idx > 0), add a Pop Out button */}
                                {idx > 0 && (
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); togglePiP(e.currentTarget.previousElementSibling.previousElementSibling); }} 
                                        style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.6)', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 8px', cursor: 'pointer', fontSize: '12px' }}
                                        title="Pop Out Window (Picture-in-Picture)"
                                    >
                                        ↗️ Pop Out
                                    </button>
                                )}
                            </div>
                        );
                    })
                ))}
            </div>

            {/* Bottom Controls */}
            <div style={{ height: '80px', backgroundColor: 'var(--bg-tertiary)', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px' }}>
                <button onClick={toggleMute} className="server-icon" style={{ backgroundColor: isMuted ? 'var(--red-danger)' : 'var(--bg-secondary)', width: '48px', height: '48px' }} title="Mute/Unmute">
                    {isMuted ? '🔇' : '🎙️'}
                </button>
                <button onClick={toggleVideo} className="server-icon" style={{ backgroundColor: isVideoOff ? 'var(--red-danger)' : 'var(--bg-secondary)', width: '48px', height: '48px' }} title="Camera On/Off">
                    {isVideoOff ? '🚫📷' : '📷'}
                </button>
                <button onClick={toggleScreenShare} className="server-icon" style={{ backgroundColor: isScreenSharing ? 'var(--brand-color)' : 'var(--bg-secondary)', width: '48px', height: '48px' }} title="Screen Share">
                    💻
                </button>
                <button onClick={startWatchParty} className="server-icon" style={{ backgroundColor: 'var(--brand-color)', width: '48px', height: '48px' }} title="Start Movie Vault Watch Party">
                    🎬
                </button>
                <button className="server-icon" style={{ backgroundColor: 'var(--red-danger)', width: '48px', height: '48px' }} title="Disconnect" onClick={() => window.location.reload()}>
                    ❌
                </button>
            </div>
        </div>
    );
};

export default VoiceRoom;
