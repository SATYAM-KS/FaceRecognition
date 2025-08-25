import React, { useState, useRef, useEffect } from 'react';
import './FaceRecognition.css';
import faceDatasetStorage from '../utils/storage';

const FaceRecognition = ({ onSuspectDetected }) => {
  const [isStreaming, setIsStreaming] = useState(false);
  const [recognizedFaces, setRecognizedFaces] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationPermission, setLocationPermission] = useState(false);
  const [locationAccuracy, setLocationAccuracy] = useState(null);
  const [gpsScans, setGpsScans] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [confirmedLocation, setConfirmedLocation] = useState(null);
  const [scanHistory, setScanHistory] = useState([]);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const recognitionIntervalRef = useRef(null);

  // Load face-api.js models and initialize
  useEffect(() => {
    if (window.faceapi) {
      window.faceapi.env.monkeyPatch({
        Canvas: HTMLCanvasElement,
        Image: HTMLImageElement,
        ImageData: ImageData,
        Video: HTMLVideoElement,
        createCanvasElement: () => document.createElement('canvas'),
        createImageElement: () => document.createElement('img')
      });
    }
    
    // Check and request location permission when component mounts
    checkLocationPermission();
  }, []);

  // Check and request location permission
  const checkLocationPermission = async () => {
    if (navigator.geolocation) {
      try {
        const permission = await navigator.permissions.query({ name: 'geolocation' });
        setLocationPermission(permission.state === 'granted');
        
        if (permission.state === 'granted') {
          getCurrentLocation();
        }
      } catch (error) {
        console.log('Permission query not supported, trying direct access');
        getCurrentLocation();
      }
    }
  };

  // Get current GPS location with high accuracy using multiple methods
  const getCurrentLocation = async () => {
    try {
      // Method 1: Try high-accuracy browser geolocation first
      const browserLocation = await getBrowserLocation();
      if (browserLocation && browserLocation.coords && 
          browserLocation.coords.lat && browserLocation.coords.lng &&
          !isNaN(browserLocation.coords.lat) && !isNaN(browserLocation.coords.lng)) {
        
        setCurrentLocation(browserLocation.coords);
        setLocationAccuracy(browserLocation.accuracy);
        setLocationPermission(true);
        console.log(`Browser GPS: ${browserLocation.coords.lat}, ${browserLocation.coords.lng} (Accuracy: ±${browserLocation.accuracy}m)`);
        
        // Method 2: Cross-reference with IP geolocation for validation
        try {
          const ipLocation = await getIPLocation();
          if (ipLocation && ipLocation.lat && ipLocation.lng) {
            const distance = calculateDistance(
              browserLocation.coords.lat, browserLocation.coords.lng,
              ipLocation.lat, ipLocation.lng
            );
            
            // If locations are too far apart (>10km), use IP location as fallback
            if (distance > 10000) {
              console.log(`Location mismatch detected. Browser: ${distance.toFixed(0)}m from IP location. Using IP location.`);
              setCurrentLocation({ lat: ipLocation.lat, lng: ipLocation.lng });
              setLocationAccuracy(100); // IP location typically has ~100m accuracy
              return { coords: { lat: ipLocation.lat, lng: ipLocation.lng }, accuracy: 100, method: 'IP Geolocation' };
            }
          }
        } catch (error) {
          console.log('IP geolocation validation failed:', error);
        }
        
        return { ...browserLocation, method: 'High-Accuracy GPS' };
      }
    } catch (error) {
      console.error('Error in primary location method:', error);
    }

    // Method 3: Fallback to IP geolocation
    try {
      const ipLocation = await getIPLocation();
      if (ipLocation && ipLocation.lat && ipLocation.lng) {
        setCurrentLocation({ lat: ipLocation.lat, lng: ipLocation.lng });
        setLocationAccuracy(100);
        setLocationPermission(true);
        console.log(`IP Geolocation fallback: ${ipLocation.lat}, ${ipLocation.lng}`);
        return { coords: { lat: ipLocation.lat, lng: ipLocation.lng }, accuracy: 100, method: 'IP Geolocation' };
      }
    } catch (error) {
      console.error('Error in IP geolocation fallback:', error);
    }

    // Method 4: Final fallback to browser geolocation with relaxed settings
    try {
      const fallbackLocation = await getBrowserLocationFallback();
      if (fallbackLocation && fallbackLocation.coords &&
          fallbackLocation.coords.lat && fallbackLocation.coords.lng) {
        setCurrentLocation(fallbackLocation.coords);
        setLocationAccuracy(fallbackLocation.accuracy);
        setLocationPermission(true);
        console.log(`Fallback GPS: ${fallbackLocation.coords.lat}, ${fallbackLocation.coords.lng}`);
        return { ...fallbackLocation, method: 'Fallback GPS' };
      }
    } catch (error) {
      console.error('All location methods failed:', error);
    }

    // If all methods fail, return null
    setLocationPermission(false);
    setCurrentLocation(null);
    setLocationAccuracy(null);
    return null;
  };

  // High-accuracy browser geolocation
  const getBrowserLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation not supported'));
        return;
      }

      const options = {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      };

      navigator.geolocation.getCurrentPosition(resolve, reject, options);
    });
  };

  // IP-based geolocation using multiple services
  const getIPLocation = async () => {
    const services = [
      'https://ipapi.co/json/',
      'https://ipinfo.io/json',
      'https://api.ipgeolocation.io/ipgeo?apiKey=free'
    ];

    for (const service of services) {
      try {
        const response = await fetch(service, { 
          method: 'GET',
          headers: { 'Accept': 'application/json' }
        });
        
        if (response.ok) {
          const data = await response.json();
          
          // Parse different response formats
          let lat, lng;
          if (data.latitude && data.longitude) {
            lat = parseFloat(data.latitude);
            lng = parseFloat(data.longitude);
          } else if (data.loc) {
            const [latStr, lngStr] = data.loc.split(',');
            lat = parseFloat(latStr);
            lng = parseFloat(lngStr);
          } else if (data.lat && data.lon) {
            lat = parseFloat(data.lat);
            lng = parseFloat(data.lon);
          }

          if (lat && lng && !isNaN(lat) && !isNaN(lng)) {
            return { lat, lng, service: service.split('/')[2] };
          }
        }
      } catch (error) {
        console.log(`IP service ${service} failed:`, error);
        continue;
      }
    }
    
    throw new Error('All IP geolocation services failed');
  };

  // Fallback browser geolocation with relaxed settings
  const getBrowserLocationFallback = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation not supported'));
        return;
      }

      const options = {
        enableHighAccuracy: false,
        timeout: 20000,
        maximumAge: 300000 // Allow 5-minute old data
      };

      navigator.geolocation.getCurrentPosition(resolve, reject, options);
    });
  };

  // Calculate distance between two coordinates (Haversine formula)
  const calculateDistance = (lat1, lng1, lat2, lng2) => {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lng2 - lng1) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  };

  // Refresh GPS location
  const refreshLocation = () => {
    getCurrentLocation();
  };

  // Start GPS scanning for multiple readings with enhanced geolocation
  const startGpsScanning = async () => {
    if (!locationPermission) {
      alert('GPS permission required. Please enable location access first.');
      return;
    }

    setIsScanning(true);
    setScanProgress(0);
    setGpsScans([]);
    setConfirmedLocation(null);

    // Perform 5 GPS scans with enhanced methods
    for (let i = 0; i < 5; i++) {
      try {
        setScanProgress((i + 1) * 20); // 20% progress per scan
        
        // Use enhanced geolocation method
        const locationData = await getCurrentLocation();
        if (locationData && locationData.coords && 
            locationData.coords.lat && locationData.coords.lng &&
            !isNaN(locationData.coords.lat) && !isNaN(locationData.coords.lng)) {
          
          const scanData = {
            id: i + 1,
            lat: parseFloat(locationData.coords.lat),
            lng: parseFloat(locationData.coords.lng),
            accuracy: locationData.accuracy && !isNaN(locationData.accuracy) ? 
              parseFloat(locationData.accuracy) : 50,
            timestamp: new Date().toISOString(),
            scanNumber: i + 1,
            method: locationData.method || 'Enhanced GPS'
          };
          
          setGpsScans(prev => [...prev, scanData]);
          setScanHistory(prev => [...prev, scanData]);
          
          console.log(`Scan ${i + 1} completed:`, scanData);
        } else {
          console.warn(`Scan ${i + 1}: Invalid location data received:`, locationData);
        }
        
        // Wait 3 seconds between scans for better accuracy and API rate limiting
        if (i < 4) {
          await new Promise(resolve => setTimeout(resolve, 3000));
        }
      } catch (error) {
        console.error(`GPS Scan ${i + 1} failed:`, error);
        // Continue with next scan even if one fails
      }
    }

    // After all scans, calculate confirmed location
    await calculateConfirmedLocation();
    setIsScanning(false);
  };



  // Calculate confirmed location from multiple scans
  const calculateConfirmedLocation = () => {
    if (gpsScans.length < 3) {
      console.log('Insufficient GPS scans for confirmation');
      return;
    }

    // Filter out scans with poor accuracy (>50 meters) and invalid coordinates
    const accurateScans = gpsScans.filter(scan => 
      scan.accuracy && scan.accuracy <= 50 && 
      scan.lat && scan.lng && 
      !isNaN(scan.lat) && !isNaN(scan.lng)
    );
    
    if (accurateScans.length < 3) {
      console.log('Insufficient accurate scans for confirmation');
      return;
    }

    // Calculate weighted average based on accuracy
    let totalWeight = 0;
    let weightedLat = 0;
    let weightedLng = 0;

    accurateScans.forEach(scan => {
      if (scan.accuracy && scan.accuracy > 0) {
        const weight = 1 / scan.accuracy; // Higher accuracy = higher weight
        totalWeight += weight;
        weightedLat += scan.lat * weight;
        weightedLng += scan.lng * weight;
      }
    });

    if (totalWeight === 0) {
      console.log('No valid weights calculated');
      return;
    }

    const confirmedLat = weightedLat / totalWeight;
    const confirmedLng = weightedLng / totalWeight;

    // Calculate average accuracy
    const avgAccuracy = accurateScans.reduce((sum, scan) => 
      sum + (scan.accuracy || 0), 0) / accurateScans.length;

    // Calculate consistency (standard deviation)
    const latVariance = accurateScans.reduce((sum, scan) => 
      sum + Math.pow((scan.lat || 0) - confirmedLat, 2), 0) / accurateScans.length;
    const lngVariance = accurateScans.reduce((sum, scan) => 
      sum + Math.pow((scan.lng || 0) - confirmedLng, 2), 0) / accurateScans.length;
    const consistency = Math.sqrt(latVariance + lngVariance);

    const confirmedLocationData = {
      lat: confirmedLat,
      lng: confirmedLng,
      accuracy: avgAccuracy,
      consistency: consistency,
      scanCount: accurateScans.length,
      timestamp: new Date().toISOString(),
      scans: accurateScans
    };

    setConfirmedLocation(confirmedLocationData);
    setCurrentLocation({ lat: confirmedLat, lng: confirmedLng });
    setLocationAccuracy(avgAccuracy);

    console.log('GPS Location Confirmed:', confirmedLocationData);
  };

  // Clear GPS scan data
  const clearGpsData = () => {
    setGpsScans([]);
    setConfirmedLocation(null);
    setScanProgress(0);
    setScanHistory([]);
  };

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: 640, 
          height: 480,
          facingMode: 'user'
        } 
      });
      
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      setIsStreaming(true);
      
      // Start face recognition
      startFaceRecognition();
      
      // Hide processing indicator after 2 seconds
      setTimeout(() => {
        setIsProcessing(false);
      }, 2000);
    } catch (error) {
      console.error('Error accessing webcam:', error);
      alert('Error accessing webcam. Please make sure you have granted camera permissions.');
    }
  };

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
    
    // Clear recognition interval
    if (recognitionIntervalRef.current) {
      clearInterval(recognitionIntervalRef.current);
      recognitionIntervalRef.current = null;
    }
    
    // Clear canvas
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    
    setRecognizedFaces([]);
  };

  const startFaceRecognition = () => {
    if (!window.faceapi) return;
    
    recognitionIntervalRef.current = setInterval(async () => {
      if (videoRef.current && videoRef.current.readyState === 4) {
        await detectAndRecognizeFaces();
      }
    }, 1000); // Process every second
  };

  const detectAndRecognizeFaces = async () => {
    if (!window.faceapi || isProcessing) return;
    
    setIsProcessing(true);
    
    try {
      // Detect faces in the video
      const detections = await window.faceapi.detectAllFaces(
        videoRef.current,
        new window.faceapi.TinyFaceDetectorOptions()
      ).withFaceLandmarks().withFaceDescriptors();

      // Clear previous drawings
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (detections.length > 0) {
        // Draw face detections
        const displaySize = { width: videoRef.current.videoWidth, height: videoRef.current.videoHeight };
        window.faceapi.matchDimensions(canvas, displaySize);
        
        const resizedDetections = window.faceapi.resizeResults(detections, displaySize);
        
        // Try to recognize faces first, then draw boxes with names
        const recognitionResults = await recognizeFaces(detections);
        
        // Draw face rectangles with names or "Unknown" labels
        resizedDetections.forEach((detection, index) => {
          const box = detection.detection.box;
          const recognitionResult = recognitionResults[index];
          
          let displayName, displayColor, displayLabel;
          
          if (recognitionResult && recognitionResult.confidence >= 60) {
            // Show name and confidence for high-confidence matches
            displayName = recognitionResult.name;
            displayColor = '#00ff00';
            displayLabel = `${displayName} (${Math.round(recognitionResult.confidence)}%)`;
          } else {
            // Show "Unknown" for low confidence or no match
            displayName = 'Unknown';
            displayColor = '#ff6b6b';
            displayLabel = 'Unknown Face';
          }
          
          const drawBox = new window.faceapi.draw.DrawBox(box, { 
            label: displayLabel,
            color: displayColor
          });
          drawBox.draw(canvas);
        });
      }
    } catch (error) {
      console.error('Error in face detection:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const recognizeFaces = async (detections) => {
    try {
      // Get stored face descriptors from enhanced storage
      const storedFaces = await faceDatasetStorage.loadDataset();
      
      if (storedFaces.length === 0) return [];

      const recognitionResults = [];
      
      detections.forEach(detection => {
        let bestMatch = null;
        let bestDistance = Infinity;
        
        storedFaces.forEach(storedFace => {
          // Handle both old single descriptor and new multiple descriptors
          const descriptors = storedFace.descriptors || [storedFace.descriptor];
          
          // Check against all descriptors for the suspect
          descriptors.forEach(descriptor => {
            const distance = window.faceapi.euclideanDistance(
              detection.descriptor,
              descriptor
            );
            
            // Lower distance means better match (threshold: 0.6)
            if (distance < 0.6 && distance < bestDistance) {
              bestDistance = distance;
              bestMatch = {
                name: storedFace.name,
                aadharNumber: storedFace.aadharNumber,
                panNumber: storedFace.panNumber,
                criminalRecord: storedFace.criminalRecord,
                confidence: (1 - distance) * 100,
                distance: distance
              };
            }
          });
        });
        
        recognitionResults.push(bestMatch);
      });
      
              // Filter out faces with confidence less than 60%
        const filteredResults = recognitionResults.filter(result => 
          result !== null && result.confidence >= 60
        );
      
      // Update the recognized faces state by accumulating new results with existing ones
      setRecognizedFaces(prevFaces => {
        // Create a map of existing faces by name for quick lookup
        const existingFacesMap = new Map();
        prevFaces.forEach(face => {
          existingFacesMap.set(face.name, face);
        });
        
        // Track new suspects for notification
        const newSuspects = [];
        
        // Add new faces or update existing ones with better confidence
        filteredResults.forEach(newFace => {
          const existingFace = existingFacesMap.get(newFace.name);
          if (!existingFace || newFace.confidence > existingFace.confidence) {
            existingFacesMap.set(newFace.name, newFace);
            // Check if this is a new suspect (not previously recognized)
            if (!existingFace) {
              newSuspects.push(newFace);
            }
          }
        });
        
        // Notify parent component about new suspects detected
        if (onSuspectDetected && newSuspects.length > 0) {
          newSuspects.forEach(suspect => {
            onSuspectDetected({
              ...suspect,
              timestamp: new Date().toISOString(),
              location: 'CCTV Camera Location',
              gpsLocation: confirmedLocation || currentLocation,
              locationAccuracy: confirmedLocation?.accuracy || locationAccuracy,
              detectionMethod: 'Face Recognition',
              cameraInfo: {
                resolution: `${videoRef.current?.videoWidth || 640}x${videoRef.current?.videoHeight || 480}`,
                timestamp: new Date().toISOString(),
                confidence: suspect.confidence
              },
              gpsValidation: confirmedLocation ? {
                scanCount: confirmedLocation.scanCount,
                consistency: confirmedLocation.consistency,
                validationStatus: 'Confirmed'
              } : {
                scanCount: 0,
                consistency: null,
                validationStatus: 'Single Reading'
              }
            });
          });
        }
        
        // Convert map back to array
        return Array.from(existingFacesMap.values());
      });
      
      return recognitionResults; // Return all results for drawing, but filtered for display
    } catch (error) {
      console.error('Error in face recognition:', error);
      return [];
    }
  };

  useEffect(() => {
    return () => {
      if (recognitionIntervalRef.current) {
        clearInterval(recognitionIntervalRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  return (
    <div className="face-recognition">
      <div className="face-recognition-header">
        <h2>Live Face Recognition</h2>
        <div className="controls">
          {!isStreaming ? (
            <button 
              className="btn btn-primary" 
              onClick={startWebcam}
              disabled={isProcessing}
            >
              🎥 Start CCTV
            </button>
          ) : (
            <button 
              className="btn btn-danger" 
              onClick={stopWebcam}
              disabled={isProcessing}
            >
              ⏹️ Stop CCTV
            </button>
          )}
        </div>
      </div>

      <div className="video-container">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="webcam-video"
        />
        <canvas
          ref={canvasRef}
          className="detection-canvas"
          width="640"
          height="480"
        />
      </div>

      <div className="confidence-info">
        <p><strong>Note:</strong> Only faces with confidence ≥60% will be identified by name. Low-confidence detections will be labeled as "Unknown Face".</p>
      </div>

      {/* GPS Status Indicator */}
      <div className="gps-status-indicator">
        <div className="gps-header">
          <h4>📍 GPS Location Status</h4>
          <div className="gps-controls">
            {!isScanning ? (
              <>
                <button 
                  className="btn btn-small btn-success"
                  onClick={startGpsScanning}
                  disabled={!locationPermission}
                >
                  🎯 Start 5-Scan GPS
                </button>
                <button 
                  className="btn btn-small btn-info"
                  onClick={refreshLocation}
                  disabled={!locationPermission}
                >
                  🔄 Single Scan
                </button>
              </>
            ) : (
              <button 
                className="btn btn-small btn-warning"
                disabled
              >
                ⏳ Scanning... {scanProgress}%
              </button>
            )}
          </div>
        </div>
        
        {/* GPS Scanning Progress */}
        {isScanning && (
          <div className="gps-scanning">
            <div className="scan-progress-bar">
              <div className="scan-progress-fill" style={{ width: `${scanProgress}%` }}></div>
            </div>
            <div className="scan-status">
              <span>🔄 GPS Scan {Math.ceil(scanProgress / 20)} of 5</span>
              <span>Enhanced API | Interval: 3s</span>
            </div>
          </div>
        )}

        {/* GPS Scan Results */}
        {gpsScans.length > 0 && (
          <div className="gps-scan-results">
            <div className="scan-results-header">
              <h5>📊 GPS Scan Results ({gpsScans.length}/5)</h5>
              <button 
                className="btn btn-small btn-outline"
                onClick={clearGpsData}
              >
                🗑️ Clear
              </button>
            </div>
            <div className="scan-list">
              {gpsScans.map((scan, index) => (
                <div key={scan.id} className="scan-item">
                  <div className="scan-number">#{scan.scanNumber}</div>
                  <div className="scan-coords">
                    {scan.lat && scan.lng ? 
                      `${scan.lat.toFixed(6)}, ${scan.lng.toFixed(6)}` : 
                      'Invalid coordinates'
                    }
                  </div>
                  <div className="scan-accuracy">
                    {scan.accuracy ? `±${scan.accuracy.toFixed(1)}m` : 'Unknown'}
                  </div>
                  <div className="scan-method">{scan.method || 'GPS'}</div>
                  <div className="scan-time">
                    {scan.timestamp ? new Date(scan.timestamp).toLocaleTimeString() : 'Invalid time'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Confirmed Location Display */}
        {confirmedLocation && (
          <div className="gps-confirmed">
            <div className="confirmed-header">
              <h5>✅ GPS Location Confirmed</h5>
              <span className="validation-badge">Validated</span>
            </div>
            <div className="confirmed-details">
              <div className="confirmed-coords">
                <strong>Final Coordinates:</strong> 
                {confirmedLocation.lat && confirmedLocation.lng ? 
                  `${confirmedLocation.lat.toFixed(6)}, ${confirmedLocation.lng.toFixed(6)}` : 
                  'Invalid coordinates'
                }
              </div>
              <div className="confirmed-accuracy">
                <strong>Average Accuracy:</strong> 
                {confirmedLocation.accuracy ? `±${confirmedLocation.accuracy.toFixed(1)} meters` : 'Unknown accuracy'}
              </div>
              <div className="confirmed-stats">
                <span>Scans: {confirmedLocation.scanCount || 0}/5</span>
                <span>Consistency: 
                  {confirmedLocation.consistency ? `±${confirmedLocation.consistency.toFixed(6)}°` : 'Unknown'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Enhanced Geolocation Status */}
        <div className="gps-details">
          {locationPermission ? (
            currentLocation ? (
              <div className="gps-success">
                <div className="location-coords">
                  <strong>Current Coordinates:</strong> 
                  {currentLocation.lat && currentLocation.lng ? 
                    `${currentLocation.lat.toFixed(6)}, ${currentLocation.lng.toFixed(6)}` : 
                    'Invalid coordinates'
                  }
                </div>
                {locationAccuracy && (
                  <div className="location-accuracy">
                    <strong>Accuracy:</strong> ±{locationAccuracy.toFixed(1)} meters
                  </div>
                )}
                <div className="location-timestamp">
                  <strong>Last Updated:</strong> {new Date().toLocaleTimeString()}
                </div>
                {confirmedLocation && (
                  <div className="location-validation">
                    <strong>Validation:</strong> {confirmedLocation.scanCount || 0}-Scan Confirmed
                  </div>
                )}
                <div className="location-method">
                  <strong>Method:</strong> Enhanced Multi-API Geolocation
                </div>
              </div>
            ) : (
              <div className="gps-loading">
                <span>⏳ Getting GPS location...</span>
              </div>
            )
          ) : (
            <div className="gps-error">
              <span>❌ GPS permission denied</span>
              <button 
                className="btn btn-small btn-warning"
                onClick={checkLocationPermission}
              >
                🔐 Request Permission
              </button>
            </div>
          )}
        </div>

        {/* Geolocation Method Info */}
        <div className="geolocation-methods">
          <h5>🔧 Geolocation Methods Available</h5>
          <div className="method-list">
            <div className="method-item">
              <span className="method-name">1. High-Accuracy GPS</span>
              <span className="method-desc">Device GPS with ±5-20m accuracy</span>
            </div>
            <div className="method-item">
              <span className="method-name">2. IP Geolocation</span>
              <span className="method-desc">Network-based with ±100m accuracy</span>
            </div>
            <div className="method-item">
              <span className="method-name">3. Cross-Validation</span>
              <span className="method-desc">GPS vs IP comparison for accuracy</span>
            </div>
            <div className="method-item">
              <span className="method-name">4. Fallback GPS</span>
              <span className="method-desc">Relaxed settings for reliability</span>
            </div>
          </div>
        </div>
      </div>

      {recognizedFaces.length > 0 && (
        <div className="recognition-results">
          <h3>Recognized Suspects (Confidence ≥60%):</h3>
          <div className="faces-list">
            {recognizedFaces.map((face, index) => (
              <div key={index} className="face-item">
                <div className="face-info">
                  <span className="face-name">{face.name}</span>
                  <div className="face-details">
                    <span className="face-aadhar">Aadhar: {face.aadharNumber}</span>
                    <span className="face-pan">PAN: {face.panNumber}</span>
                    {face.criminalRecord && (
                      <span className="face-criminal-record">
                        <strong>⚠️ Criminal Record:</strong> {face.criminalRecord}
                      </span>
                    )}
                  </div>
                </div>
                <span className="face-confidence">
                  {face.confidence.toFixed(1)}% confidence
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {isProcessing && (
        <div className="processing-indicator">
          <div className="spinner"></div>
          <span>Processing faces...</span>
        </div>
      )}
    </div>
  );
};

export default FaceRecognition;
