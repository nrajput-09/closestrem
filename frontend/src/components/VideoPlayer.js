import React, { useState, useRef, useEffect }  from 'react';
import React, { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

// Keep the socket outside the component to prevent multiple connections on re-render
const socket = io('http://127.0.0.1:5000', {
    transports: ['websocket'],
    upgrade: false
});

const VideoPlayer = ({ room, username }) => {
    const videoRef = useRef(null);

    useEffect(() => {
        // 1. Join the room
        socket.emit('join_room', { room, username });

        // 2. Listen for sync commands from the server
        socket.on('receive_sync', (data) => {
            if (videoRef.current) {
                // Drift correction: update time if we are > 0.5 seconds apart
                if (Math.abs(videoRef.current.currentTime - data.time) > 0.5) {
                    videoRef.current.currentTime = data.time;
                }

                if (data.action === 'play') {
                    videoRef.current.play().catch(() => console.log("User interaction required for play"));
                } else if (data.action === 'pause') {
                    videoRef.current.pause();
                }
            }
        });

        // 3. CLEANUP: Turn off the listener when the user leaves
        return () => {
            socket.off('receive_sync');
        };
    }, [room, username]);

    // Send "Play" to friends
    const handlePlay = () => {
        socket.emit('video_sync', {
            room,
            action: 'play',
            time: videoRef.current.currentTime
        });
    };

    // Send "Pause" to friends
    const handlePause = () => {
        socket.emit('video_sync', {
            room,
            action: 'pause',
            time: videoRef.current.currentTime
        });
    };

    const startScreenShare = async () => {
        try {
            const screenStream = await navigator.mediaDevices.getDisplayMedia({
                video: { cursor: "always" },
                audio: true
            });

            // Replace the video source with the screen stream
            videoRef.current.srcObject = screenStream;
            videoRef.current.play();

            // Optional: Notify friends via Socket.io that you are sharing screen
            socket.emit('screen_share_started', { room });
        } catch (err) {
            console.error("Error sharing screen: ", err);
        }
    };

    // Send "Seeking" (Jumping to a time) to friends
    const handleSeek = () => {
        socket.emit('video_sync', {
            room,
            action: 'seek',
            time: videoRef.current.currentTime
        });
    };

    return (
        <div className="player-wrapper">
            <div className="toolbar">
                <input type="file" onChange={handleFileUpload} id="upload" hidden />
                <label htmlFor="upload" className="btn">📁 Upload Movie</label>
                <button onClick={startScreenShare} className="btn">🖥️ Share Screen</button>
            </div>

            <video ref={videoRef} controls className="main-video">
                <source src={movieUrl} type="video/mp4" />
            </video>
        </div>
    );

    return (
        <div className="video-container" style={{ borderRadius: '10px', overflow: 'hidden', boxShadow: '0 0 20px rgba(0,0,0,0.5)' }}>
            <video
                ref={videoRef}
                controls
                onPlay={handlePlay}
                onPause={handlePause}
                onSeeked={handleSeek}
                width="100%"
                style={{ backgroundColor: '#000' }}
            >
                <source src="https://www.w3schools.com/html/mov_bbb.mp4" type="video/mp4" />
                Your browser does not support the video tag.
            </video>
        </div>
    );
};

export default VideoPlayer;