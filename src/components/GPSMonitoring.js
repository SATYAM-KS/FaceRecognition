import React, { useState, useEffect, useRef } from 'react';
import './GPSMonitoring.css';
import faceDatasetStorage from '../utils/storage';

const GPSMonitoring = ({ detectedSuspect }) => {
  const [suspects, setSuspects] = useState([]);
  const [selectedSuspect, setSelectedSuspect] = useState(null);
  const [map, setMap] = useState(null);
  const [isTracking, setIsTracking] = useState(false);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState(null);
  const [syncNotification, setSyncNotification] = useState(null);
  const [showSuspectSelector, setShowSuspectSelector] = useState(false);
  const [availableSuspects, setAvailableSuspects] = useState([]);
  const [selectedSuspectIds, setSelectedSuspectIds] = useState(new Set());
  const [loadingSuspects, setLoadingSuspects] = useState(false);
  const mapRef = useRef(null);
  const trackingIntervalRef = useRef(null);
  const scriptLoadedRef = useRef(false);

  // Load suspects from shared storage
  const loadSuspectsFromStorage = async () => {
    try {
      console.log('Manual sync: Loading suspects from storage...');
      const storedSuspects = await faceDatasetStorage.loadDataset();
      console.log('Manual sync: Found', storedSuspects?.length || 0, 'total suspects in storage');
      
      if (storedSuspects && storedSuspects.length > 0) {
        // Filter suspects that have GPS location data
        const suspectsWithLocation = storedSuspects.filter(suspect => {
          const hasLocation = suspect.lastKnownLocation && 
                            suspect.lastKnownLocation.lat && 
                            suspect.lastKnownLocation.lng;
          console.log(`Manual sync: Suspect ${suspect.name}: GPS location =`, suspect.lastKnownLocation, 'Has location:', hasLocation);
          return hasLocation;
        });
        
        console.log('Manual sync: Found', suspectsWithLocation.length, 'suspects with GPS data');
        
        if (suspectsWithLocation.length > 0) {
          setSuspects(suspectsWithLocation);
          console.log(`Manual sync: Successfully loaded ${suspectsWithLocation.length} suspects with GPS data`);
          
          // Update map if it exists
          if (map) {
            clearMapMarkers();
            addSuspectMarkers(map);
          }
        } else {
          setSuspects([]);
          console.log('Manual sync: No suspects with GPS location data found in storage');
        }
      } else {
        setSuspects([]);
        console.log('Manual sync: No suspects found in storage');
      }
    } catch (error) {
      console.error('Manual sync: Error loading suspects from storage:', error);
      setSuspects([]);
    }
  };

  // Load all available suspects for selection
  const loadAvailableSuspects = async () => {
    try {
      setLoadingSuspects(true);
      console.log('🔍 Loading available suspects for selection...');
      const storedSuspects = await faceDatasetStorage.loadDataset();
      console.log('🔍 Found', storedSuspects?.length || 0, 'suspects in storage');
      
      if (storedSuspects && storedSuspects.length > 0) {
        // Add GPS status to each suspect
        const suspectsWithStatus = storedSuspects.map(suspect => {
          const hasGPS = !!(suspect.lastKnownLocation && 
                           suspect.lastKnownLocation.lat && 
                           suspect.lastKnownLocation.lng);
          console.log(`🔍 Suspect ${suspect.name}: GPS =`, suspect.lastKnownLocation, 'Has GPS:', hasGPS);
          return {
            ...suspect,
            hasGPS
          };
        });
        
        console.log('🔍 Setting', suspectsWithStatus.length, 'available suspects');
        setAvailableSuspects(suspectsWithStatus);
        
        // Pre-select suspects that are already in GPS monitoring
        const currentSuspectIds = new Set(suspects.map(s => s.id));
        console.log('🔍 Pre-selecting', currentSuspectIds.size, 'current suspects');
        setSelectedSuspectIds(currentSuspectIds);
      } else {
        console.log('🔍 No suspects found in storage');
        setAvailableSuspects([]);
        setSelectedSuspectIds(new Set());
      }
    } catch (error) {
      console.error('🔍 Error loading available suspects:', error);
      setAvailableSuspects([]);
    } finally {
      setLoadingSuspects(false);
    }
  };

  // Add selected suspects to GPS monitoring
  const addSelectedSuspects = async () => {
    try {
      const selectedSuspects = availableSuspects.filter(suspect => 
        selectedSuspectIds.has(suspect.id)
      );
      
      if (selectedSuspects.length === 0) {
        alert('Please select at least one suspect to add.');
        return;
      }

      // Update suspects list
      setSuspects(selectedSuspects);
      
      // Update map if it exists
      if (map) {
        clearMapMarkers();
        // Only add markers for suspects with GPS data
        const suspectsWithGPS = selectedSuspects.filter(s => s.hasGPS);
        if (suspectsWithGPS.length > 0) {
          addSuspectMarkers(map);
        }
      }

      // Show success notification
      setSyncNotification({
        type: 'success',
        message: `✅ Added ${selectedSuspects.length} suspect${selectedSuspects.length > 1 ? 's' : ''} to GPS monitoring!`,
        suspects: selectedSuspects
      });
      setTimeout(() => setSyncNotification(null), 5000);

      // Close selector
      setShowSuspectSelector(false);
      
    } catch (error) {
      console.error('Error adding selected suspects:', error);
      alert('Error adding suspects to GPS monitoring. Please try again.');
    }
  };

  useEffect(() => {
    // Load suspects from shared storage
    loadSuspectsFromStorage();
    
    // Initialize map after a short delay to ensure DOM is ready
    const timer = setTimeout(() => {
      initializeMapWithRetry();
    }, 500);

    return () => {
      clearTimeout(timer);
      if (map) {
        map.remove();
        setMap(null);
      }
      if (trackingIntervalRef.current) {
        clearInterval(trackingIntervalRef.current);
      }
    };
  }, []);

  // Separate effect for map initialization
  useEffect(() => {
    if (suspects.length > 0 && !map) {
      // Retry map initialization when suspects are loaded
      setTimeout(() => {
        initializeMapWithRetry();
      }, 1000);
    }
  }, [suspects, map]);

  // Effect to update map markers when suspects change
  useEffect(() => {
    if (map && suspects.length > 0) {
      // Clear existing markers and add new ones
      clearMapMarkers();
      addSuspectMarkers(map);
    }
  }, [suspects, map]);

  // Real-time synchronization with dataset manager
  useEffect(() => {
    const syncWithDataset = async () => {
      try {
        const storedSuspects = await faceDatasetStorage.loadDataset();
        console.log('Auto-sync: Found', storedSuspects?.length || 0, 'total suspects in storage');
        
        if (storedSuspects && storedSuspects.length > 0) {
          // Show all suspects but indicate which ones have GPS data
          const allSuspects = storedSuspects.map(suspect => ({
            ...suspect,
            hasGPS: !!(suspect.lastKnownLocation && 
                      suspect.lastKnownLocation.lat && 
                      suspect.lastKnownLocation.lng)
          }));
          
          console.log('Auto-sync: Processing', allSuspects.length, 'total suspects');
          
          // Filter suspects that have GPS location data for map display
          const suspectsWithLocation = allSuspects.filter(suspect => suspect.hasGPS);
          
          console.log('Auto-sync: Found', suspectsWithLocation.length, 'suspects with GPS data');
          
          // Always update suspects list with all suspects
          setSuspects(allSuspects);
          
          // Update map if it exists and we have suspects with GPS data
          if (map && suspectsWithLocation.length > 0) {
            clearMapMarkers();
            addSuspectMarkers(map);
          }
          
          // Show notification for new suspects with GPS data
          const currentSuspectIds = new Set(suspects.map(s => s.id));
          const newSuspectsWithGPS = suspectsWithLocation.filter(s => !currentSuspectIds.has(s.id));
          
          if (newSuspectsWithGPS.length > 0) {
            console.log(`Auto-syncing ${newSuspectsWithGPS.length} new suspects with GPS data from dataset manager`);
            
            setSyncNotification({
              type: 'success',
              message: `🆕 ${newSuspectsWithGPS.length} new suspect${newSuspectsWithGPS.length > 1 ? 's' : ''} with GPS data automatically added!`,
              suspects: newSuspectsWithGPS
            });
            
            setTimeout(() => setSyncNotification(null), 5000);
          }
        } else {
          console.log('Auto-sync: No suspects found in storage');
          setSuspects([]);
        }
      } catch (error) {
        console.error('Error in auto-sync:', error);
        setSuspects([]);
      }
    };

    // Set up periodic synchronization every 3 seconds
    const syncInterval = setInterval(syncWithDataset, 3000);
    
    // Also sync when the component becomes visible (user switches tabs)
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        console.log('Tab became visible, triggering sync');
        syncWithDataset();
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    // Initial sync
    console.log('Initial sync triggered');
    syncWithDataset();

    return () => {
      clearInterval(syncInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [map]); // Remove suspects dependency to avoid infinite loops

  // Cleanup effect
  useEffect(() => {
    return () => {
      if (map) {
        try {
          map.remove();
        } catch (error) {
          console.error('Error removing map:', error);
        }
        setMap(null);
      }
      if (trackingIntervalRef.current) {
        clearInterval(trackingIntervalRef.current);
      }
      // Clear user location marker
      if (window.userLocationMarker) {
        try {
          window.userLocationMarker.remove();
          window.userLocationMarker = null;
        } catch (error) {
          console.error('Error removing user marker:', error);
        }
      }
    };
  }, [map]);

  // Load available suspects when selector is opened
  useEffect(() => {
    if (showSuspectSelector) {
      loadAvailableSuspects();
    }
  }, [showSuspectSelector]);

  const initializeMapWithRetry = async () => {
    // Prevent multiple initializations
    if (map || !mapRef.current) {
      return;
    }
    
    // Check if the container already has a map
    if (mapRef.current._leaflet_id) {
      return;
    }
    
    // Check if the container is visible
    const rect = mapRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      // Container not visible yet, try again later
      setTimeout(() => initializeMapWithRetry(), 200);
      return;
    }

    setMapLoading(true);
    setMapError(null);

    // Set a timeout to prevent infinite loading
    const timeoutId = setTimeout(() => {
      if (mapLoading) {
        setMapError('Map loading timeout. Please check your internet connection and try again.');
        setMapLoading(false);
      }
    }, 30000); // 30 seconds timeout

    try {
      // Load Leaflet if not already loaded
      if (!window.L) {
        await loadLeaflet();
      }

      // If Leaflet still not loaded after attempts, show error
      if (!window.L) {
        console.error('Failed to load Leaflet after multiple attempts');
        setMapError('Failed to load map library. Please refresh the page.');
        setMapLoading(false);
        clearTimeout(timeoutId);
        return;
      }
      
      const leafletMap = window.L.map(mapRef.current).setView([20.5937, 78.9629], 5); // Center of India
      
      // Add OpenStreetMap tiles with fallback options
      const tileLayer = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
        subdomains: 'abc'
      }).addTo(leafletMap);

      // Add fallback tile layer in case OpenStreetMap fails
      const fallbackTileLayer = window.L.tileLayer('https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png', {
        attribution: '© Stadia Maps © OpenMapTiles © OpenStreetMap contributors',
        maxZoom: 20
      });

      // Try to load fallback if main tiles fail
      tileLayer.on('tileerror', () => {
        console.log('Switching to fallback tile provider');
        tileLayer.remove();
        fallbackTileLayer.addTo(leafletMap);
      });

      setMap(leafletMap);
      setMapLoading(false);
      clearTimeout(timeoutId);
      
      // Add markers for all suspects (if any)
      if (suspects.length > 0) {
        addSuspectMarkers(leafletMap);
      }
      
      console.log('Map initialized successfully');
    } catch (error) {
      console.error('Error initializing map:', error);
      setMapError('Error initializing map. Please try refreshing the page.');
      setMapLoading(false);
      clearTimeout(timeoutId);
    }
  };

  const loadLeaflet = async () => {
    if (window.L) return; // Already loaded
    
    try {
      // Load Leaflet CSS
      if (!document.querySelector('link[href*="leaflet"]')) {
        await loadLeafletCSS();
      }

      // Load Leaflet JS
      if (!window.L) {
        await loadLeafletJS();
      }
    } catch (error) {
      console.error('Error loading Leaflet:', error);
      throw error;
    }
  };

  const loadLeafletCSS = () => {
    return new Promise((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.crossOrigin = '';
      
      link.onload = () => resolve();
      link.onerror = () => reject(new Error('Failed to load Leaflet CSS'));
      
      document.head.appendChild(link);
    });
  };

  const loadLeafletJS = () => {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.crossOrigin = '';
      
      script.onload = () => {
        console.log('Leaflet JS loaded successfully');
        resolve();
      };
      script.onerror = () => reject(new Error('Failed to load Leaflet JS'));
      
      document.head.appendChild(script);
    });
  };

  const showMapError = (message) => {
    if (mapRef.current) {
      mapRef.current.innerHTML = `
        <div style="
          display: flex; 
          flex-direction: column; 
          align-items: center; 
          justify-content: center; 
          height: 100%; 
          background: #f8f9fa; 
          border: 2px dashed #dee2e6;
          border-radius: 10px;
          padding: 20px;
          text-align: center;
        ">
          <div style="font-size: 3rem; margin-bottom: 15px;">🗺️</div>
          <h3 style="margin: 0 0 10px 0; color: #6c757d;">Map Loading Error</h3>
          <p style="margin: 0 0 15px 0; color: #6c757d;">${message}</p>
          <button onclick="window.location.reload()" style="
            padding: 10px 20px; 
            background: #007bff; 
            color: white; 
            border: none; 
            border-radius: 5px; 
            cursor: pointer;
          ">🔄 Refresh Page</button>
        </div>
      `;
    }
  };

  const clearMapMarkers = () => {
    if (!map) return;
    
    // Clear existing markers
    suspects.forEach(suspect => {
      if (suspect.marker) {
        suspect.marker.remove();
        suspect.marker = null;
      }
    });
    
    // Clear existing path
    if (map.suspectPath) {
      map.suspectPath.remove();
      map.suspectPath = null;
    }
  };

  const addSuspectMarkers = (leafletMap) => {
    if (!suspects || suspects.length === 0) {
      return;
    }
    
    suspects.forEach(suspect => {
      const marker = window.L.marker([suspect.lastKnownLocation.lat, suspect.lastKnownLocation.lng])
        .addTo(leafletMap)
        .bindPopup(`
          <div class="marker-popup">
            <h4>${suspect.name}</h4>
            <p><strong>Status:</strong> ${suspect.status}</p>
            <p><strong>Last Seen:</strong> ${suspect.lastSeen}</p>
            <p><strong>Criminal Record:</strong> ${suspect.criminalRecord}</p>
            ${suspect.distanceFromUser ? `<p><strong>Distance:</strong> ${suspect.distanceFromUser.toFixed(1)} km from you</p>` : ''}
          </div>
        `);
      
      // Store marker reference
      suspect.marker = marker;
    });
    
    // Draw paths between active suspects if there are multiple
    const activeSuspects = suspects.filter(s => s.status === 'Active');
    if (activeSuspects.length > 1) {
      const coordinates = activeSuspects.map(s => [s.lastKnownLocation.lat, s.lastKnownLocation.lng]);
      const path = window.L.polyline(coordinates, {
        color: '#e74c3c',
        weight: 3,
        opacity: 0.7,
        dashArray: '10, 10'
      }).addTo(leafletMap);
      
      // Store path reference
      leafletMap.suspectPath = path;
    }
  };

  const startTracking = () => {
    if (!isTracking) {
      setIsTracking(true);
      
      // Simulate real-time GPS updates
      trackingIntervalRef.current = setInterval(() => {
        setSuspects(prevSuspects => 
          prevSuspects.map(suspect => {
            if (suspect.status === 'Active') {
              // Simulate movement with small random changes
              const latChange = (Math.random() - 0.5) * 0.01;
              const lngChange = (Math.random() - 0.5) * 0.01;
              
              const newLocation = {
                lat: suspect.lastKnownLocation.lat + latChange,
                lng: suspect.lastKnownLocation.lng + lngChange
              };
              
              // Update marker position
              if (suspect.marker && map) {
                suspect.marker.setLatLng([newLocation.lat, newLocation.lng]);
              }
              
              return {
                ...suspect,
                lastKnownLocation: newLocation,
                lastSeen: new Date().toLocaleString()
              };
            }
            return suspect;
          })
        );
              }, 5000); // Update every 5 seconds
        
        // Update suspect path
        if (map && map.suspectPath) {
          const activeSuspects = suspects.filter(s => s.status === 'Active');
          if (activeSuspects.length > 1) {
            const coordinates = activeSuspects.map(s => [s.lastKnownLocation.lat, s.lastKnownLocation.lng]);
            map.suspectPath.setLatLngs(coordinates);
          }
        }
    }
  };

  const stopTracking = () => {
    if (isTracking) {
      setIsTracking(false);
      if (trackingIntervalRef.current) {
        clearInterval(trackingIntervalRef.current);
        trackingIntervalRef.current = null;
      }
    }
  };

  const addNewSuspect = async () => {
    const suspectNames = [
      "Alex Rodriguez", "Sarah Chen", "Michael Thompson", "Lisa Patel", 
      "David Kim", "Emma Wilson", "James Brown", "Maria Garcia"
    ];
    const randomName = suspectNames[Math.floor(Math.random() * suspectNames.length)];
    
    // Generate random location within India
    const randomLat = 8 + Math.random() * 25; // Between 8°N and 33°N
    const randomLng = 68 + Math.random() * 20; // Between 68°E and 88°E
    
    const newSuspect = {
      id: Date.now(),
      name: randomName,
      aadharNumber: `${Math.floor(Math.random() * 9000) + 1000}-${Math.floor(Math.random() * 9000) + 1000}-${Math.floor(Math.random() * 9000) + 1000}`,
      panNumber: `${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${Math.floor(Math.random() * 9000) + 1000}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`,
      criminalRecord: "Pending investigation",
      lastKnownLocation: { lat: randomLat, lng: randomLng },
      status: "Active",
      lastSeen: new Date().toLocaleString()
    };
    
    // Add to shared storage
    try {
      const currentDataset = await faceDatasetStorage.loadDataset();
      const updatedDataset = [...currentDataset, newSuspect];
      await faceDatasetStorage.saveDataset(updatedDataset);
      
      // Update local state
      setSuspects(prev => [...prev, newSuspect]);
      
      // Add marker to map
      if (map && window.L) {
        const marker = window.L.marker([newSuspect.lastKnownLocation.lat, newSuspect.lastKnownLocation.lng])
          .addTo(map)
          .bindPopup(`
            <div class="marker-popup">
              <h4>${newSuspect.name}</h4>
              <p><strong>Status:</strong> ${newSuspect.status}</p>
              <p><strong>Last Seen:</strong> ${newSuspect.lastSeen}</p>
              <p><strong>Criminal Record:</strong> ${newSuspect.criminalRecord}</p>
            </div>
          `);
        newSuspect.marker = marker;
      }
      
      alert(`Successfully added ${newSuspect.name} to the GPS monitoring system!`);
    } catch (error) {
      console.error('Error saving suspect to storage:', error);
      alert('Error saving suspect. Please try again.');
    }
  };

  const updateSuspectStatus = async (suspectId, newStatus) => {
    try {
      // Update local state
      setSuspects(prev => 
        prev.map(suspect => 
          suspect.id === suspectId 
            ? { ...suspect, status: newStatus }
            : suspect
        )
      );
      
      // Update shared storage
      const suspect = suspects.find(s => s.id === suspectId);
      if (suspect && suspect.lastKnownLocation) {
        await faceDatasetStorage.updateSuspectLocation(suspectId, suspect.lastKnownLocation, newStatus);
      }
    } catch (error) {
      console.error('Error updating suspect status:', error);
    }
  };

  const removeSuspectFromActiveList = async (suspectId) => {
    try {
      // Remove the suspect from the active suspects list
      setSuspects(prev => prev.filter(suspect => suspect.id !== suspectId));
      
      // Update the suspect status to 'Inactive' in storage instead of deleting
      await faceDatasetStorage.updateSuspectStatus(suspectId, 'Inactive');
      
      console.log(`Suspect removed from active list`);
      
      // Show notification
      setSyncNotification({
        type: 'success',
        message: '✅ Suspect removed from active list',
        suspects: null
      });
      setTimeout(() => setSyncNotification(null), 3000);
    } catch (error) {
      console.error('Error removing suspect from active list:', error);
      
      // Show error notification
      setSyncNotification(null);
      setTimeout(() => setSyncNotification(null), 3000);
    }
  };

  const centerOnSuspect = (suspect) => {
    if (!map) return;
    
    if (suspect.lastKnownLocation && suspect.lastKnownLocation.lat && suspect.lastKnownLocation.lng) {
      map.setView([suspect.lastKnownLocation.lat, suspect.lastKnownLocation.lng], 12);
      suspect.marker?.openPopup();
    } else {
      // If no GPS data, show a message
      setSyncNotification({
        type: 'error',
        message: '⚠️ No GPS data available for this suspect',
        suspects: null
      });
      setTimeout(() => setSyncNotification(null), 3000);
    }
  };

  const centerOnUserLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          if (map) {
            map.setView([latitude, longitude], 12);
            
            // Add user location marker if it doesn't exist
            if (!window.userLocationMarker) {
              window.userLocationMarker = window.L.marker([latitude, longitude])
                .addTo(map)
                .bindPopup(`
                  <div class="marker-popup">
                    <h4>📍 Your Location</h4>
                    <p><strong>Coordinates:</strong> ${latitude.toFixed(4)}, ${longitude.toFixed(4)}</p>
                  </div>
                `);
            } else {
              window.userLocationMarker.setLatLng([latitude, longitude]);
            }
            
            // Update suspects with distance from user
            updateSuspectDistances(latitude, longitude);
          }
        },
        (error) => {
          console.error('Error getting location:', error);
          alert('Unable to get your location. Please check location permissions.');
        }
      );
    } else {
      alert('Geolocation is not supported by this browser.');
    }
  };

  const updateSuspectDistances = (userLat, userLng) => {
    setSuspects(prev => 
      prev.map(suspect => {
        const distance = calculateDistance(
          userLat, userLng,
          suspect.lastKnownLocation.lat, suspect.lastKnownLocation.lng
        );
        return { ...suspect, distanceFromUser: distance };
      })
    );
  };

  const calculateDistance = (lat1, lng1, lat2, lng2) => {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  return (
    <div className="gps-monitoring">
      {/* Auto-sync notification */}
      {syncNotification && (
        <div className={`sync-notification ${syncNotification.type}`}>
          <div className="notification-content">
            <span className="notification-message">{syncNotification.message}</span>
            <button 
              className="notification-close"
              onClick={() => setSyncNotification(null)}
            >
              ×
            </button>
          </div>
          {syncNotification.suspects && (
            <div className="notification-details">
              <strong>New suspects:</strong> {syncNotification.suspects.map(s => s.name).join(', ')}
            </div>
          )}
        </div>
      )}

      <div className="gps-header">
        <div className="header-left">
          <h2>GPS Suspect Monitoring</h2>
          <div className="sync-status">
            <span className="sync-indicator">🔄</span>
            <span className="sync-text">Auto-sync active</span>
            <span className="suspect-count">({suspects.length} suspects)</span>
          </div>
        </div>
        <div className="gps-controls">
          <button 
            className={`btn ${isTracking ? 'btn-danger' : 'btn-success'}`}
            onClick={isTracking ? stopTracking : startTracking}
          >
            {isTracking ? '⏹️ Stop Tracking' : '▶️ Start Tracking'}
          </button>
          <button className="btn btn-primary" onClick={addNewSuspect}>
            ➕ Add Suspect
          </button>
          <button className="btn btn-info" onClick={centerOnUserLocation}>
            📍 My Location
          </button>
          <button className="btn btn-secondary" onClick={async () => {
            setSyncNotification({
              type: 'success',
              message: '🔄 Manual sync completed!',
              suspects: null
            });
            setTimeout(() => setSyncNotification(null), 3000);
            await loadSuspectsFromStorage();
          }}>
            🔄 Manual Sync
          </button>
          <button className="btn btn-primary" onClick={() => setShowSuspectSelector(true)}>
            👥 Select Suspects
          </button>
        </div>
      </div>

      {/* Detected Suspect Alert */}
      {detectedSuspect && (
        <div className="detected-suspect-alert">
          <div className="alert-header">
            <h3>🚨 Recently Detected Suspect</h3>
            <span className="detection-time">{new Date(detectedSuspect.timestamp).toLocaleTimeString()}</span>
          </div>
          <div className="suspect-details">
            <div className="suspect-info">
              <span className="suspect-name">{detectedSuspect.name}</span>
              <span className="suspect-confidence">{detectedSuspect.confidence.toFixed(1)}% confidence</span>
            </div>
            <div className="suspect-location">
              <strong>Detection Location:</strong> {detectedSuspect.location}
              {detectedSuspect.gpsLocation && (
                <div className="gps-coordinates">
                  <strong>📍 GPS:</strong> {detectedSuspect.gpsLocation.lat.toFixed(6)}, {detectedSuspect.gpsLocation.lng.toFixed(6)}
                  {detectedSuspect.locationAccuracy && (
                    <span className="accuracy-badge">±{detectedSuspect.locationAccuracy.toFixed(1)}m</span>
                  )}
                  {detectedSuspect.gpsValidation && (
                    <div className="gps-validation-info">
                      <span className={`validation-status ${detectedSuspect.gpsValidation.validationStatus === 'Confirmed' ? 'confirmed' : 'single'}`}>
                        {detectedSuspect.gpsValidation.validationStatus}
                      </span>
                      {detectedSuspect.gpsValidation.scanCount > 0 && (
                        <span className="scan-count">
                          {detectedSuspect.gpsValidation.scanCount}-Scan
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            {detectedSuspect.cameraInfo && (
              <div className="camera-info">
                <strong>📹 Camera:</strong> {detectedSuspect.cameraInfo.resolution} | {detectedSuspect.detectionMethod}
              </div>
            )}
            <div className="suspect-actions">
              <button className="btn btn-primary" onClick={() => centerOnSuspect(detectedSuspect)}>
                📍 Track on Map
              </button>
              <button className="btn btn-info" onClick={() => setSelectedSuspect(detectedSuspect)}>
                📋 View Details
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="gps-content">
        <div className="suspects-panel">
          <div className="panel-header">
            <h3>Active Suspects</h3>
            <div className="panel-status">
              <div className="real-time-indicator">
                <span className="pulse-dot"></span>
                <span className="indicator-text">Real-time</span>
              </div>
              <div className="sync-status-display">
                <small>Last sync: {new Date().toLocaleTimeString()}</small>
                <small>Storage: {suspects.length > 0 ? `${suspects.length} suspects` : 'Empty'}</small>
              </div>
            </div>
          </div>
          <div className="suspects-list">
            {suspects.length > 0 ? (
              suspects.map(suspect => (
                <div 
                  key={suspect.id} 
                  className={`suspect-item ${suspect.status === 'Active' ? 'active' : 'inactive'} ${!suspect.hasGPS ? 'no-gps' : ''}`}
                  onClick={() => suspect.hasGPS ? centerOnSuspect(suspect) : null}
                >
                  <div className="suspect-header">
                    <span className="suspect-name">{suspect.name}</span>
                    <div className="suspect-status-group">
                      <span className={`suspect-status ${suspect.status.toLowerCase()}`}>
                        {suspect.status}
                      </span>
                      <span className={`gps-status ${suspect.hasGPS ? 'gps-available' : 'gps-missing'}`}>
                        {suspect.hasGPS ? '📍 GPS' : '❌ No GPS'}
                      </span>
                    </div>
                  </div>
                  <div className="suspect-details">
                    <p><strong>Aadhar:</strong> {suspect.aadharNumber}</p>
                    <p><strong>PAN:</strong> {suspect.panNumber}</p>
                    <p><strong>Record:</strong> {suspect.criminalRecord}</p>
                    <p><strong>Last Seen:</strong> {suspect.lastSeen}</p>
                    {suspect.hasGPS ? (
                      <p><strong>Location:</strong> {suspect.lastKnownLocation.lat.toFixed(4)}, {suspect.lastKnownLocation.lng.toFixed(4)}</p>
                    ) : (
                      <p className="gps-warning"><strong>Location:</strong> <span className="warning-text">No GPS data available</span></p>
                    )}
                    {suspect.hasGPS && suspect.distanceFromUser && (
                      <p><strong>Distance:</strong> {suspect.distanceFromUser.toFixed(1)} km from you</p>
                    )}
                  </div>
                  <div className="suspect-actions">
                    <select 
                      value={suspect.status}
                      onChange={(e) => updateSuspectStatus(suspect.id, e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                      <option value="Arrested">Arrested</option>
                    </select>
                    <button 
                      className="btn btn-sm btn-info"
                      onClick={(e) => {
                        e.stopPropagation();
                        centerOnSuspect(suspect);
                      }}
                    >
                      📍 Center
                    </button>
                    <button 
                      className="btn btn-sm btn-danger"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`Are you sure you want to remove ${suspect.name} from the active suspects list?`)) {
                          removeSuspectFromActiveList(suspect.id);
                        }
                      }}
                      title="Remove from active list"
                    >
                      🗑️ Remove
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="no-suspects-message">
                <div className="no-suspects-icon">📋</div>
                <h4>No Suspects Found</h4>
                <p>{suspects.length === 0 ? 'No suspects found in the dataset.' : 'No suspects with GPS location data are currently available.'}</p>
                <div className="no-suspects-actions">
                  <p><strong>To add suspects:</strong></p>
                  <ol>
                    <li>Go to <strong>Dataset Manager</strong> tab</li>
                    <li>Add new suspect with GPS location enabled</li>
                    <li>Return here to monitor them</li>
                  </ol>
                  {suspects.length > 0 && (
                    <div className="gps-update-hint">
                      <p><strong>💡 Tip:</strong> You can also update existing suspects with GPS data using the "Update All Existing Suspects with GPS Data" button in Dataset Manager.</p>
                    </div>
                  )}
                  <button 
                    className="btn btn-primary"
                    onClick={() => {
                      // This will be handled by the parent component to switch tabs
                      window.location.hash = '#dataset-manager';
                    }}
                  >
                    📁 Go to Dataset Manager
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="map-container">
          <div ref={mapRef} className="leaflet-map">
            {mapLoading && (
              <div className="map-loading">
                <div className="loading-spinner"></div>
                <p>Loading map...</p>
                <small>This may take a few seconds</small>
              </div>
            )}
            {mapError && (
              <div className="map-error">
                <div style={{fontSize: '3rem', marginBottom: '15px'}}>🗺️</div>
                <h3>Map Loading Error</h3>
                <p>{mapError}</p>
                <button 
                  className="btn btn-primary"
                  onClick={() => {
                    setMapError(null);
                    setMapLoading(true);
                    initializeMapWithRetry();
                  }}
                >
                  🔄 Retry Loading
                </button>
              </div>
            )}
          </div>
          <div className="map-info">
            {suspects.length > 0 ? (
              <>
                <p><strong>Map Controls:</strong></p>
                <ul>
                  <li>Click on suspect cards to center map</li>
                  <li>Click on markers for details</li>
                  <li>Drag to pan, scroll to zoom</li>
                </ul>
                <div className="map-legend">
                  <p><strong>Legend:</strong></p>
                  <div className="legend-items">
                    <span className="legend-item">
                      <span className="legend-marker suspect-marker">📍</span> Suspect Location
                    </span>
                    <span className="legend-item">
                      <span className="legend-marker user-marker">📍</span> Your Location
                    </span>
                    <span className="legend-item">
                      <span className="legend-marker path-marker">━</span> Suspect Path
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="map-no-suspects-info">
                <p><strong>🗺️ Interactive Map Ready</strong></p>
                <p>No suspects are currently being monitored.</p>
                <p><strong>To start monitoring:</strong></p>
                <ol>
                  <li>Add suspects in Dataset Manager with GPS enabled</li>
                  <li>Return here to track their movements</li>
                  <li>Use the map to visualize suspect locations</li>
                </ol>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="gps-footer">
        <div className="tracking-info">
          <p>
            <strong>Tracking Status:</strong> {isTracking ? '🟢 Active' : '🔴 Inactive'}
          </p>
          {suspects.length > 0 ? (
            <>
              <p>
                <strong>Total Suspects:</strong> {suspects.length} | 
                <strong>Active:</strong> {suspects.filter(s => s.status === 'Active').length} | 
                <strong>Inactive:</strong> {suspects.filter(s => s.status === 'Inactive').length} | 
                <strong>Arrested:</strong> {suspects.filter(s => s.status === 'Arrested').length}
              </p>
              {suspects.some(s => s.distanceFromUser) && (
                <p>
                  <strong>Nearest Suspect:</strong> {
                    suspects
                      .filter(s => s.distanceFromUser && s.status === 'Active')
                      .sort((a, b) => a.distanceFromUser - b.distanceFromUser)[0]?.name || 'None'
                  } 
                  ({suspects
                    .filter(s => s.distanceFromUser && s.status === 'Active')
                    .sort((a, b) => a.distanceFromUser - b.distanceFromUser)[0]?.distanceFromUser?.toFixed(1) || 'N/A'} km)
                </p>
              )}
            </>
          ) : (
            <p>
              <strong>Status:</strong> <span style={{color: '#6c757d'}}>No suspects available for monitoring</span>
            </p>
          )}
        </div>
      </div>

      {/* Suspect Selector Modal */}
      {showSuspectSelector && (
        <div className="modal-overlay" onClick={() => setShowSuspectSelector(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>👥 Select Suspects for GPS Monitoring</h3>
              <button 
                className="modal-close"
                onClick={() => setShowSuspectSelector(false)}
              >
                ×
              </button>
            </div>
            
            <div className="modal-body">
              {loadingSuspects ? (
                <div className="loading-suspects">
                  <div className="loading-spinner"></div>
                  <p>Loading suspects from dataset...</p>
                </div>
              ) : availableSuspects.length > 0 ? (
                <>
                  <p className="modal-description">
                    Select suspects from your dataset to add to GPS monitoring. 
                    Suspects with GPS data will appear on the map.
                  </p>
                  
                  <div className="suspects-selection-grid">
                    {availableSuspects.map((suspect) => (
                      <div 
                        key={suspect.id} 
                        className={`suspect-selection-card ${selectedSuspectIds.has(suspect.id) ? 'selected' : ''}`}
                        onClick={() => {
                          const newSelected = new Set(selectedSuspectIds);
                          if (newSelected.has(suspect.id)) {
                            newSelected.delete(suspect.id);
                          } else {
                            newSelected.add(suspect.id);
                          }
                          setSelectedSuspectIds(newSelected);
                        }}
                      >
                        <div className="selection-card-header">
                          <input
                            type="checkbox"
                            checked={selectedSuspectIds.has(suspect.id)}
                            onChange={() => {}} // Handled by onClick on parent
                            className="selection-checkbox"
                          />
                          <span className="suspect-name">{suspect.name}</span>
                          <span className={`gps-status ${suspect.hasGPS ? 'gps-available' : 'gps-missing'}`}>
                            {suspect.hasGPS ? '📍 GPS' : '❌ No GPS'}
                          </span>
                        </div>
                        
                        <div className="selection-card-details">
                          <p><strong>Aadhar:</strong> {suspect.aadharNumber}</p>
                          <p><strong>PAN:</strong> {suspect.panNumber}</p>
                          <p><strong>Status:</strong> {suspect.status || 'Active'}</p>
                          {suspect.hasGPS && (
                            <p><strong>GPS:</strong> {suspect.lastKnownLocation.lat.toFixed(4)}, {suspect.lastKnownLocation.lng.toFixed(4)}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  <div className="selection-summary">
                    <p>
                      <strong>Selected:</strong> {selectedSuspectIds.size} of {availableSuspects.length} suspects
                    </p>
                    <p>
                      <strong>With GPS:</strong> {availableSuspects.filter(s => selectedSuspectIds.has(s.id) && s.hasGPS).length} suspects
                    </p>
                  </div>
                </>
              ) : (
                <div className="no-suspects-message">
                  <div className="no-suspects-icon">📋</div>
                  <h4>No Suspects Available</h4>
                  <p>No suspects found in your dataset.</p>
                  <div className="no-suspects-actions">
                    <button 
                      className="btn btn-primary"
                      onClick={() => {
                        setShowSuspectSelector(false);
                        // Navigate to Dataset Manager
                        window.location.hash = '#dataset-manager';
                      }}
                    >
                      📁 Go to Dataset Manager
                    </button>
                    <button 
                      className="btn btn-secondary"
                      onClick={loadAvailableSuspects}
                    >
                      🔄 Refresh Data
                    </button>
                  </div>
                </div>
              )}
            </div>
            
            <div className="modal-footer">
              <button 
                className="btn btn-secondary"
                onClick={() => setShowSuspectSelector(false)}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary"
                onClick={addSelectedSuspects}
                disabled={selectedSuspectIds.size === 0}
              >
                ✅ Add Selected Suspects ({selectedSuspectIds.size})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GPSMonitoring;
