import React, { useEffect, useRef, useState } from 'react';

const WebRTCCall = ({ currentUser, sendSignal, incomingSignals, onEndCall }) => {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({});
  const peers = useRef({}); // Mapping username -> RTCPeerConnection
  const localVideoRef = useRef(null);

  // Configuration for WebRTC
  const rtcConfig = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' }
    ]
  };

  // 1. Initialize Local Stream
  useEffect(() => {
    let mounted = true;
    const initLocalMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (mounted) {
          setLocalStream(stream);
          if (localVideoRef.current) localVideoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Failed to get local media", err);
        alert("Failed to access camera or microphone.");
        onEndCall();
      }
    };
    initLocalMedia();

    return () => {
      mounted = false;
      // Cleanup on unmount
      if (localStream) {
        localStream.getTracks().forEach(t => t.stop());
      }
      Object.values(peers.current).forEach(pc => pc.close());
    };
  }, []);

  // Create a new RTCPeerConnection for a specific user
  const createPeerConnection = (targetUser, stream) => {
    if (peers.current[targetUser]) return peers.current[targetUser];

    const pc = new RTCPeerConnection(rtcConfig);
    
    // Add local tracks
    stream.getTracks().forEach(track => pc.addTrack(track, stream));

    // Handle ICE Candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({
          type: 'webrtc_ice',
          target: targetUser,
          candidate: event.candidate
        });
      }
    };

    // Handle Remote Stream
    pc.ontrack = (event) => {
      setRemoteStreams(prev => ({
        ...prev,
        [targetUser]: event.streams[0]
      }));
    };

    peers.current[targetUser] = pc;
    return pc;
  };

  // 2. Process Incoming Signals
  useEffect(() => {
    if (!localStream || !incomingSignals.length) return;

    const processSignals = async () => {
      // Get the latest unprocessed signal
      const signal = incomingSignals[incomingSignals.length - 1];
      const { type, sender, target } = signal;

      // Ignore if not meant for us (or broadcast 'all')
      if (target !== 'all' && target !== currentUser.username) return;
      if (sender === currentUser.username) return;

      try {
        if (type === 'webrtc_offer') {
          // Received an offer, create PC, set remote, answer
          const pc = createPeerConnection(sender, localStream);
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          
          sendSignal({
            type: 'webrtc_answer',
            target: sender,
            sdp: answer
          });
        } 
        else if (type === 'webrtc_answer') {
          // Received answer to our offer
          const pc = peers.current[sender];
          if (pc && pc.signalingState !== 'stable') {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          }
        } 
        else if (type === 'webrtc_ice') {
          // Received ICE candidate
          const pc = peers.current[sender];
          if (pc) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          }
        }
      } catch (err) {
        console.error("Error processing WebRTC signal", err);
      }
    };

    processSignals();
  }, [incomingSignals, localStream]);

  // Initiate call to someone (or everyone)
  const initiateCall = async (targetUser = 'all') => {
    if (!localStream) return;

    // For a mesh network demo, we would normally send offers to specific online users.
    // Here we just broadcast an offer. Real apps would target specific users.
    const pc = createPeerConnection(targetUser, localStream);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    sendSignal({
      type: 'webrtc_offer',
      target: targetUser,
      sdp: offer
    });
  };

  const handleEndCall = () => {
      if (localStream) {
          localStream.getTracks().forEach(t => t.stop());
      }
      Object.values(peers.current).forEach(pc => pc.close());
      peers.current = {};
      setRemoteStreams({});
      onEndCall();
  };

  return (
    <div className="royal-card" style={{ padding: '1rem', marginBottom: '1rem', background: 'rgba(75, 0, 130, 0.2)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h3 style={{ color: 'var(--gold-accent)' }}>Live Encrypted Call</h3>
        <div>
          <button className="royal-button" style={{ padding: '0.5rem', fontSize: '0.8rem', marginRight: '0.5rem' }} onClick={() => initiateCall('all')}>
            Broadcast Offer
          </button>
          <button className="royal-button" style={{ padding: '0.5rem', fontSize: '0.8rem', background: 'var(--ruby-red)' }} onClick={handleEndCall}>
            End Call
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '1rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
        {/* Local Video */}
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <video 
            ref={localVideoRef} 
            autoPlay 
            muted 
            style={{ width: '200px', height: '150px', borderRadius: '8px', objectFit: 'cover', background: '#000' }} 
          />
          <div style={{ position: 'absolute', bottom: '4px', left: '8px', color: 'white', textShadow: '1px 1px 2px black', fontSize: '0.8rem' }}>
            You
          </div>
        </div>

        {/* Remote Videos */}
        {Object.entries(remoteStreams).map(([username, stream]) => (
          <RemoteVideo key={username} username={username} stream={stream} />
        ))}
      </div>
    </div>
  );
};

// Helper component for remote videos to attach srcObject
const RemoteVideo = ({ username, stream }) => {
  const videoRef = useRef(null);
  
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div style={{ position: 'relative', flexShrink: 0 }}>
      <video 
        ref={videoRef} 
        autoPlay 
        style={{ width: '200px', height: '150px', borderRadius: '8px', objectFit: 'cover', background: '#000' }} 
      />
      <div style={{ position: 'absolute', bottom: '4px', left: '8px', color: 'white', textShadow: '1px 1px 2px black', fontSize: '0.8rem' }}>
        {username}
      </div>
    </div>
  );
};

export default WebRTCCall;
