import React, { useState, useEffect, useRef } from 'react';
import './App.css';
import FaceRecognition from './components/FaceRecognition';
import DatasetManager from './components/DatasetManager';
import GPSMonitoring from './components/GPSMonitoring';
import Header from './components/Header';

function App() {
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Loading face recognition models...');
  const [activeTab, setActiveTab] = useState('face-recognition');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState('');
  const [detectedSuspect, setDetectedSuspect] = useState(null);
  const [showSuspectAlert, setShowSuspectAlert] = useState(false);

  useEffect(() => {
    // Load face-api.js models
    const loadModels = async () => {
      try {
        setLoadingMessage('Loading face detection models...');
        
        // Wait for face-api.js to be available (loaded from CDN)
        let attempts = 0;
        while (!window.faceapi && attempts < 50) {
          await new Promise(resolve => setTimeout(resolve, 100));
          attempts++;
        }
        
        if (!window.faceapi) {
          throw new Error('face-api.js failed to load from CDN');
        }
        
        // Check if faceapi is available
        if (!window.faceapi.nets) {
          throw new Error('face-api.js nets property not available');
        }
        
        setLoadingMessage('Loading face recognition models...');
        
        try {
          // Try local models first
          await window.faceapi.nets.tinyFaceDetector.loadFromUri('/models');
          await window.faceapi.nets.faceLandmark68Net.loadFromUri('/models');
          await window.faceapi.nets.faceRecognitionNet.loadFromUri('/models');
          console.log('✅ Local models loaded successfully');
        } catch (localError) {
          console.warn('⚠️ Local models failed, trying CDN models...', localError);
          // Fallback to CDN models
          await window.faceapi.nets.tinyFaceDetector.loadFromUri('https://justadudewhohacks.github.io/face-api.js/models');
          await window.faceapi.nets.faceLandmark68Net.loadFromUri('https://justadudewhohacks.github.io/face-api.js/models');
          await window.faceapi.nets.faceRecognitionNet.loadFromUri('https://justadudewhohacks.github.io/face-api.js/models');
          console.log('✅ CDN models loaded successfully');
        }
        
        setIsModelLoaded(true);
        setLoadingMessage('');
      } catch (error) {
        console.error('Error loading models:', error);
        setLoadingMessage(`Error loading models: ${error.message}`);
      }
    };

    loadModels();
  }, []);

  const handleLogin = (email, password) => {
    if (email === 'admin@gmail.com' && password === 'admin123') {
      setIsAuthenticated(true);
      setAuthError('');
      localStorage.setItem('redzone_authenticated', 'true');
    } else {
      setAuthError('Invalid email or password');
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('redzone_authenticated');
  };

  const handleSuspectDetected = (suspect) => {
    setDetectedSuspect(suspect);
    setShowSuspectAlert(true);
    // Auto-redirect to GPS monitoring after 2 seconds
    setTimeout(() => {
      setActiveTab('gps-monitoring');
      setShowSuspectAlert(false);
    }, 2000);
  };

  // Check if user is already authenticated
  useEffect(() => {
    const isAuth = localStorage.getItem('redzone_authenticated') === 'true';
    setIsAuthenticated(isAuth);
  }, []);

  if (!isModelLoaded) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p className="loading-text">{loadingMessage}</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <div className="auth-header">
            <h1>RedZone Admin Panel</h1>
            <p>Secure Access Required</p>
          </div>
          <LoginForm onLogin={handleLogin} error={authError} />
        </div>
      </div>
    );
  }

  return (
    <div className="App">
      <Header onLogout={handleLogout} />
      <main className="main-content">
        <div className="tab-navigation">
          <button 
            className={`tab-btn ${activeTab === 'face-recognition' ? 'active' : ''}`}
            onClick={() => setActiveTab('face-recognition')}
          >
            Live Surveillance
          </button>
          <button 
            className={`tab-btn ${activeTab === 'gps-monitoring' ? 'active' : ''}`}
            onClick={() => setActiveTab('gps-monitoring')}
          >
            GPS Tracking
          </button>
          <button 
            className={`tab-btn ${activeTab === 'dataset-manager' ? 'active' : ''}`}
            onClick={() => setActiveTab('dataset-manager')}
          >
            Suspect Database
          </button>
        </div>
        
        {showSuspectAlert && detectedSuspect && (
          <div className="suspect-alert">
            <div className="alert-content">
              <h3>🚨 Suspect Detected!</h3>
              <p><strong>{detectedSuspect.name}</strong> has been identified with {detectedSuspect.confidence}% confidence.</p>
              <p>Redirecting to GPS monitoring in 2 seconds...</p>
            </div>
          </div>
        )}
        
        <div className="tab-content">
          {activeTab === 'face-recognition' && <FaceRecognition onSuspectDetected={handleSuspectDetected} />}
          {activeTab === 'gps-monitoring' && <GPSMonitoring detectedSuspect={detectedSuspect} />}
          {activeTab === 'dataset-manager' && <DatasetManager />}
        </div>
      </main>
    </div>
  );
}

// Login Form Component
const LoginForm = ({ onLogin, error }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    onLogin(email, password);
  };

  return (
    <form onSubmit={handleSubmit} className="login-form">
      <div className="form-group">
        <label htmlFor="email">Email</label>
        <input
          type="email"
          id="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email"
          required
        />
      </div>
      <div className="form-group">
        <label htmlFor="password">Password</label>
        <input
          type="password"
          id="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          required
        />
      </div>
      {error && <div className="auth-error">{error}</div>}
      <button type="submit" className="login-btn">
        🔐 Sign In
      </button>
    </form>
  );
};

export default App;
