import React, { useState, useEffect } from 'react';
import './DatasetManager.css';
import faceDatasetStorage from '../utils/storage';

const DatasetManager = () => {
  const [dataset, setDataset] = useState([]);
  const [newSuspectName, setNewSuspectName] = useState('');
  const [newSuspectAadhar, setNewSuspectAadhar] = useState('');
  const [newSuspectPAN, setNewSuspectPAN] = useState('');
  const [newSuspectCriminalRecord, setNewSuspectCriminalRecord] = useState('');
  const [selectedImages, setSelectedImages] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [storageStats, setStorageStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // GPS Location states
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationPermission, setLocationPermission] = useState(false);
  const [includeLocation, setIncludeLocation] = useState(true);
  
  // Modal state
  const [showAddSuspectModal, setShowAddSuspectModal] = useState(false);

  useEffect(() => {
    loadDatasetFromStorage();
    checkLocationPermission();
  }, []);

  // Check and migrate old blob URLs to base64 if needed
  useEffect(() => {
    const migrateOldImages = async () => {
      if (dataset.length > 0) {
        let needsMigration = false;
        const migratedDataset = dataset.map(suspect => {
          if (suspect.images && suspect.images.length > 0) {
            const migratedImages = suspect.images.map(img => {
              if (typeof img.image === 'string' && img.image.startsWith('blob:')) {
                needsMigration = true;
                return { ...img, image: null }; // Mark for removal
              }
              return img;
            });
            return { ...suspect, images: migratedImages };
          }
          return suspect;
        });
        
        if (needsMigration) {
          console.log('Migrating old blob URLs to base64...');
          // Remove suspects with invalid images
          const validDataset = migratedDataset.filter(suspect => 
            suspect.images && suspect.images.some(img => img.image !== null)
          );
          await saveDataset(validDataset);
          setDataset(validDataset);
        }
      }
    };
    
    migrateOldImages();
  }, [dataset]);

  // Cleanup temporary URLs when component unmounts
  useEffect(() => {
    return () => {
      // Clean up any temporary URLs that might have been created
      // This is a safety measure for any URLs that might have been created
    };
  }, []);

  const checkLocationPermission = () => {
    if (navigator.geolocation) {
      navigator.permissions.query({ name: 'geolocation' }).then((result) => {
        setLocationPermission(result.state === 'granted');
        if (result.state === 'granted') {
          getCurrentLocation();
        }
      });
    }
  };

  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setCurrentLocation({ lat: latitude, lng: longitude });
          setLocationPermission(true);
        },
        (error) => {
          console.error('Error getting location:', error);
          setLocationPermission(false);
          setCurrentLocation(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000
        }
      );
    }
  };

  // Function to update existing suspects with GPS data
  const updateExistingSuspectsWithGPS = async () => {
    if (!currentLocation) {
      alert('Please get your current location first!');
      return;
    }

    try {
      setIsProcessing(true);
      
      // Update all existing suspects that don't have GPS data
      const updatedDataset = dataset.map(suspect => {
        if (!suspect.lastKnownLocation) {
          return {
            ...suspect,
            lastKnownLocation: currentLocation,
            locationHistory: [{
              location: currentLocation,
              timestamp: new Date().toISOString(),
              status: 'Active'
            }],
            status: 'Active',
            lastSeen: new Date().toISOString()
          };
        }
        return suspect;
      });

      await saveDataset(updatedDataset);
      alert(`Successfully updated ${updatedDataset.filter(s => s.lastKnownLocation).length} suspects with GPS data!`);
      
    } catch (error) {
      console.error('Error updating suspects with GPS:', error);
      alert('Error updating suspects with GPS data. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const loadDatasetFromStorage = async () => {
    setIsLoading(true);
    try {
      const data = await faceDatasetStorage.loadDataset();
      setDataset(data);
      
      // Get storage statistics
      const stats = faceDatasetStorage.getStorageStats();
      setStorageStats(stats);
    } catch (error) {
      console.error('Error loading dataset:', error);
      setDataset([]);
    } finally {
      setIsLoading(false);
    }
  };

  const saveDataset = async (newDataset) => {
    try {
      const success = await faceDatasetStorage.saveDataset(newDataset);
      if (success) {
        setDataset(newDataset);
        
        // Update storage stats
        const stats = faceDatasetStorage.getStorageStats();
        setStorageStats(stats);
      } else {
        alert('Warning: Failed to save dataset to some storage locations. Data may not be fully persistent.');
      }
    } catch (error) {
      console.error('Error saving dataset:', error);
      alert('Error saving dataset. Please try again.');
    }
  };

  const handleImageSelect = (event) => {
    const files = Array.from(event.target.files);
    const validImages = files.filter(file => file.type.startsWith('image/'));
    
    if (validImages.length === 0) {
      alert('Please select valid image files.');
      return;
    }
    
    setSelectedImages(prev => [...prev, ...validImages]);
  };

  const removeImage = (index) => {
    setSelectedImages(prev => {
      const newImages = prev.filter((_, i) => i !== index);
      // Clean up any temporary URLs for removed images
      if (prev[index] instanceof File) {
        // If we had created a temporary URL, revoke it
        // Note: We don't store the URLs, so this is just for cleanup
      }
      return newImages;
    });
  };

  // Helper function to get image source (handles both File objects and base64 strings)
  const getImageSource = (image) => {
    if (typeof image === 'string') {
      // If it's already a base64 string, return it directly
      return image;
    } else if (image instanceof File) {
      // If it's a File object, create a temporary URL for preview
      return URL.createObjectURL(image);
    }
    return image; // Fallback
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = Array.from(e.dataTransfer.files);
      const validImages = files.filter(file => file.type.startsWith('image/'));
      
      if (validImages.length === 0) {
        alert('Please drop valid image files.');
        return;
      }
      
      setSelectedImages(prev => [...prev, ...validImages]);
    }
  };

  const addSuspectToDataset = async () => {
    if (!newSuspectName.trim() || selectedImages.length < 3) {
      alert('Please enter a name and select at least 3 images.');
      return;
    }

    if (!newSuspectAadhar.trim() || newSuspectAadhar.length !== 12 || !/^\d+$/.test(newSuspectAadhar)) {
      alert('Please enter a valid 12-digit Aadhar card number.');
      return;
    }

    if (!newSuspectPAN.trim() || !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(newSuspectPAN)) {
      alert('Please enter a valid PAN card number in format ABCDE1234F.');
      return;
    }

    setIsProcessing(true);

    try {
      const processedImages = [];
      
      // Process each image
      for (let i = 0; i < selectedImages.length; i++) {
        const image = selectedImages[i];
        
        // Create a canvas to process the image
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const img = new Image();

        await new Promise((resolve, reject) => {
          img.onload = async () => {
            try {
              canvas.width = img.width;
              canvas.height = img.height;
              ctx.drawImage(img, 0, 0);

              // Detect faces in the uploaded image
              const detections = await window.faceapi.detectAllFaces(
                canvas,
                new window.faceapi.TinyFaceDetectorOptions()
              ).withFaceLandmarks().withFaceDescriptors();

              if (detections.length === 0) {
                reject(new Error(`No faces detected in image ${i + 1}. Please try another image.`));
                return;
              }

              if (detections.length > 1) {
                reject(new Error(`Multiple faces detected in image ${i + 1}. Please use an image with only one face.`));
                return;
              }

              // Get the face descriptor
              const faceDescriptor = detections[0].descriptor;
              
              // Convert image to base64 for persistent storage
              // Compress image to keep storage size reasonable
              const maxWidth = 800; // Maximum width for storage
              const maxHeight = 600; // Maximum height for storage
              
              let finalCanvas = canvas;
              let finalCtx = ctx;
              
              // Resize if image is too large
              if (img.width > maxWidth || img.height > maxHeight) {
                const scale = Math.min(maxWidth / img.width, maxHeight / img.height);
                const newWidth = img.width * scale;
                const newHeight = img.height * scale;
                
                const resizedCanvas = document.createElement('canvas');
                const resizedCtx = resizedCanvas.getContext('2d');
                resizedCanvas.width = newWidth;
                resizedCanvas.height = newHeight;
                
                resizedCtx.drawImage(img, 0, 0, newWidth, newHeight);
                finalCanvas = resizedCanvas;
                finalCtx = resizedCtx;
              }
              
              const base64Image = finalCanvas.toDataURL('image/jpeg', 0.8); // 80% quality for reasonable file size
              
              processedImages.push({
                image: base64Image,
                descriptor: Array.from(faceDescriptor)
              });
              
              resolve();
            } catch (error) {
              reject(error);
            }
          };

          img.src = URL.createObjectURL(image);
        });
      }

      // Create new suspect entry with multiple images
      const newSuspect = {
        id: Date.now(),
        name: newSuspectName.trim(),
        aadharNumber: newSuspectAadhar.trim(),
        panNumber: newSuspectPAN.trim(),
        criminalRecord: newSuspectCriminalRecord.trim(),
        images: processedImages,
        primaryImage: processedImages[0].image, // Use first image as primary
        descriptors: processedImages.map(img => img.descriptor),
        // GPS Location data
        lastKnownLocation: includeLocation && currentLocation ? currentLocation : null,
        locationHistory: includeLocation && currentLocation ? [{
          location: currentLocation,
          timestamp: new Date().toISOString(),
          status: 'Active'
        }] : [],
        status: 'Active',
        lastSeen: new Date().toISOString(),
        addedAt: new Date().toISOString()
      };

      // Add to dataset
      const updatedDataset = [...dataset, newSuspect];
      await saveDataset(updatedDataset);

      // Reset form
      setNewSuspectName('');
      setNewSuspectAadhar('');
      setNewSuspectPAN('');
      setNewSuspectCriminalRecord('');
      setSelectedImages([]);
      setIsProcessing(false);

      alert(`Successfully added ${newSuspect.name} to the dataset with ${processedImages.length} images!`);
    } catch (error) {
      console.error('Error processing images:', error);
      alert(`Error processing images: ${error.message}`);
      setIsProcessing(false);
    }
  };

  const removeSuspect = (suspectId) => {
    const updatedDataset = dataset.filter(suspect => suspect.id !== suspectId);
    saveDataset(updatedDataset);
  };

  const clearDataset = async () => {
    if (window.confirm('Are you sure you want to clear the entire dataset? This action cannot be undone.')) {
      try {
        await faceDatasetStorage.clearAllStorage();
        setDataset([]);
        
        // Update storage stats
        const stats = faceDatasetStorage.getStorageStats();
        setStorageStats(stats);
        
        alert('Dataset cleared successfully from all storage locations.');
      } catch (error) {
        console.error('Error clearing dataset:', error);
        alert('Error clearing dataset. Please try again.');
      }
    }
  };

  const exportDataset = () => {
    try {
      faceDatasetStorage.exportToFile(dataset);
    } catch (error) {
      console.error('Error exporting dataset:', error);
      alert('Error exporting dataset. Please try again.');
    }
  };

  const importDataset = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      alert('Please select a valid JSON file.');
      return;
    }

    try {
      setIsProcessing(true);
      const importedData = await faceDatasetStorage.importFromFile(file);
      
      if (importedData && importedData.length > 0) {
        // Merge with existing data, avoiding duplicates
        const existingIds = new Set(dataset.map(suspect => suspect.id));
        const newData = importedData.filter(suspect => !existingIds.has(suspect.id));
        
        if (newData.length === 0) {
          alert('All imported data already exists in the dataset.');
        } else {
          const mergedDataset = [...dataset, ...newData];
          await saveDataset(mergedDataset);
          alert(`Successfully imported ${newData.length} new suspect(s) to the dataset!`);
        }
      } else {
        alert('No valid data found in the imported file.');
      }
    } catch (error) {
      console.error('Error importing dataset:', error);
      alert(`Error importing dataset: ${error.message}`);
    } finally {
      setIsProcessing(false);
      // Reset file input
      event.target.value = '';
    }
  };

  const refreshStorageStats = () => {
    const stats = faceDatasetStorage.getStorageStats();
    setStorageStats(stats);
  };

  if (isLoading) {
    return (
      <div className="dataset-manager">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Loading dataset...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dataset-manager">
      <div className="dataset-header">
        <h2>Face Dataset Manager</h2>
        <div className="dataset-stats">
          <span className="stat">
            {dataset.length} suspect{dataset.length !== 1 ? 's' : ''} in dataset
          </span>
          <div className="dataset-actions">
            <button 
              className="btn btn-primary btn-small" 
              onClick={exportDataset}
              disabled={dataset.length === 0}
            >
              📤 Export
            </button>
            <label className="btn btn-secondary btn-small import-btn">
              📥 Import
              <input
                type="file"
                accept=".json"
                onChange={importDataset}
                style={{ display: 'none' }}
              />
            </label>
            {dataset.length > 0 && (
              <button 
                className="btn btn-danger btn-small" 
                onClick={clearDataset}
              >
                🗑️ Clear All
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Storage Information */}
      {storageStats && (
        <div className="storage-info">
          <h3>Storage Information</h3>
          <div className="storage-stats-grid">
            <div className="storage-stat">
              <span className="stat-label">Primary Storage:</span>
              <span className={`stat-value ${storageStats.indexedDB.available ? 'success' : 'warning'}`}>
                {storageStats.indexedDB.available ? 'IndexedDB ✅' : 'localStorage ⚠️'}
              </span>
            </div>
            <div className="storage-stat">
              <span className="stat-label">Backup Storage:</span>
              <span className={`stat-value ${storageStats.backup.available ? 'success' : 'error'}`}>
                {storageStats.backup.available ? 'Available ✅' : 'Unavailable ❌'}
              </span>
            </div>
            <div className="storage-stat">
              <span className="stat-label">Last Updated:</span>
              <span className="stat-value">
                {dataset.length > 0 ? new Date(dataset[dataset.length - 1].addedAt).toLocaleString() : 'Never'}
              </span>
            </div>
          </div>
          <button 
            className="btn btn-small refresh-stats-btn" 
            onClick={refreshStorageStats}
          >
            🔄 Refresh Stats
          </button>
        </div>
      )}

      <div className="add-suspect-section">
        <h3>Add New Suspect</h3>
        <button
          className="btn btn-primary add-suspect-btn"
          onClick={() => setShowAddSuspectModal(true)}
        >
          ➕ Add New Suspect
        </button>
      </div>

      {dataset.length > 0 && (
        <div className="dataset-list">
          <h3>Current Dataset</h3>
          <div className="suspects-grid">
            {dataset.map((suspect) => (
              <div key={suspect.id} className="suspect-card">
                <div className="suspect-image">
                  <img 
                    src={getImageSource(suspect.primaryImage || suspect.image)} 
                    alt={suspect.name}
                    onError={(e) => {
                      e.target.style.display = 'none';
                      e.target.nextSibling.style.display = 'flex';
                    }}
                  />
                  <div className="image-placeholder" style={{display: 'none'}}>
                    <span>📷</span>
                    <small>Image unavailable</small>
                  </div>
                  {suspect.images && suspect.images.length > 1 && (
                    <div className="image-count-badge">
                      +{suspect.images.length - 1}
                    </div>
                  )}
                </div>
                <div className="suspect-info">
                  <div className="suspect-header">
                    <h4 className="suspect-name">{suspect.name}</h4>
                    {suspect.criminalRecord && (
                      <span className="criminal-record-badge">
                        Criminal Record: {suspect.criminalRecord}
                      </span>
                    )}
                  </div>
                  <div className="suspect-details">
                    <p className="suspect-aadhar">Aadhar: {suspect.aadharNumber}</p>
                    <p className="suspect-pan">PAN: {suspect.panNumber}</p>
                    {suspect.lastKnownLocation && (
                      <p className="suspect-location">
                        <strong>📍 GPS:</strong> {suspect.lastKnownLocation.lat.toFixed(4)}, {suspect.lastKnownLocation.lng.toFixed(4)}
                      </p>
                    )}
                    <p className="suspect-date">
                      Added: {new Date(suspect.addedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="suspect-actions">
                  <button
                    className="btn btn-danger btn-small remove-btn"
                    onClick={() => removeSuspect(suspect.id)}
                  >
                    🗑️ Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Suspect Modal */}
      {showAddSuspectModal && (
        <div className="modal-overlay" onClick={() => setShowAddSuspectModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add New Suspect</h3>
              <button 
                className="modal-close"
                onClick={() => setShowAddSuspectModal(false)}
              >
                ×
              </button>
            </div>
            
            <div className="modal-body">
              <div className="form-group">
                <label htmlFor="modalSuspectName">Suspect's Name: *</label>
                <input
                  type="text"
                  id="modalSuspectName"
                  value={newSuspectName}
                  onChange={(e) => setNewSuspectName(e.target.value)}
                  placeholder="Enter suspect's full name"
                  className="form-input"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="modalSuspectAadhar">Aadhar Card Number: *</label>
                <input
                  type="text"
                  id="modalSuspectAadhar"
                  value={newSuspectAadhar}
                  onChange={(e) => setNewSuspectAadhar(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="Enter 12-digit Aadhar number"
                  className="form-input"
                  maxLength="12"
                  required
                />
                <small className="form-hint">12 digits only (numbers only)</small>
              </div>

              <div className="form-group">
                <label htmlFor="modalSuspectPAN">PAN Card Number: *</label>
                <input
                  type="text"
                  id="modalSuspectPAN"
                  value={newSuspectPAN}
                  onChange={(e) => setNewSuspectPAN(e.target.value.toUpperCase().slice(0, 10))}
                  placeholder="Format: ABCDE1234F"
                  className="form-input"
                  maxLength="10"
                  required
                />
                <small className="form-hint">Format: ABCDE1234F (5 letters + 4 numbers + 1 letter)</small>
              </div>

              <div className="form-group">
                <label htmlFor="modalSuspectCriminalRecord">Criminal Record Details:</label>
                <textarea
                  id="modalSuspectCriminalRecord"
                  value={newSuspectCriminalRecord}
                  onChange={(e) => setNewSuspectCriminalRecord(e.target.value)}
                  placeholder="Enter any known criminal records, cases, or relevant information..."
                  className="form-textarea"
                  rows="3"
                />
                <small className="form-hint">Optional: Include case numbers, charges, dates, etc.</small>
              </div>

              {/* GPS Location Section */}
              <div className="form-group">
                <label>GPS Location Capture:</label>
                <div className="location-controls">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={includeLocation}
                      onChange={(e) => setIncludeLocation(e.target.checked)}
                    />
                    Include current GPS location
                  </label>
                  
                  {includeLocation && (
                    <div className="location-status">
                      {locationPermission ? (
                        currentLocation ? (
                          <div className="location-success">
                            <span>📍 Location captured: {currentLocation.lat.toFixed(6)}, {currentLocation.lng.toFixed(6)}</span>
                            <button
                              type="button"
                              className="btn btn-small btn-info"
                              onClick={getCurrentLocation}
                            >
                              🔄 Refresh Location
                            </button>
                          </div>
                        ) : (
                          <div className="location-loading">
                            <span>⏳ Getting current location...</span>
                            <button
                              type="button"
                              className="btn btn-small btn-info"
                              onClick={getCurrentLocation}
                            >
                              📍 Get Location
                            </button>
                          </div>
                        )
                      ) : (
                        <div className="location-error">
                          <span>❌ Location permission denied</span>
                          <button
                            type="button"
                            className="btn btn-small btn-warning"
                            onClick={getCurrentLocation}
                          >
                            🔐 Request Permission
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <small className="form-hint">
                  {includeLocation 
                    ? "Current GPS coordinates will be captured and linked to this suspect for tracking purposes."
                    : "GPS location will not be captured. You can enable this later in the GPS monitoring system."
                  }
                </small>
              </div>

              <div className="form-group">
                <label>Upload Images: * (Minimum 3 required)</label>
                <div
                  className={`image-upload-area ${dragActive ? 'drag-active' : ''}`}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                >
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageSelect}
                    className="file-input"
                    id="modalImageInput"
                  />
                  <label htmlFor="modalImageInput" className="upload-label">
                    {selectedImages.length > 0 ? (
                      <div className="selected-images">
                        <div className="images-grid">
                          {selectedImages.map((image, index) => (
                            <div key={index} className="image-preview">
                              <img 
                                src={getImageSource(image)} 
                                alt={`Preview ${index + 1}`}
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                  e.target.nextSibling.style.display = 'flex';
                                }}
                              />
                              <div className="image-placeholder" style={{display: 'none'}}>
                                <span>📷</span>
                                <small>Image unavailable</small>
                              </div>
                              <button
                                type="button"
                                className="remove-image-btn"
                                onClick={() => removeImage(index)}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                        <span className="upload-text">
                          {selectedImages.length}/3+ images selected
                        </span>
                        <span className="upload-hint">
                          {selectedImages.length < 3 ? `Need ${3 - selectedImages.length} more image(s)` : 'Ready to process'}
                        </span>
                      </div>
                    ) : (
                      <>
                        <span className="upload-icon">📷</span>
                        <span className="upload-text">
                          Click to select or drag & drop multiple images
                        </span>
                        <span className="upload-hint">
                          Minimum 3 images required, each with only one clear face
                          <br />
                          <small style={{color: '#10b981', fontWeight: '500'}}>
                            💾 Images are automatically compressed and stored permanently
                          </small>
                        </span>
                      </>
                    )}
                  </label>
                </div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button
                className="btn btn-secondary"
                onClick={() => setShowAddSuspectModal(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  addSuspectToDataset();
                  setShowAddSuspectModal(false);
                }}
                disabled={!newSuspectName.trim() || selectedImages.length < 3 || !newSuspectAadhar.trim() || newSuspectAadhar.length !== 12 || !newSuspectPAN.trim() || newSuspectPAN.length !== 10 || isProcessing}
              >
                {isProcessing ? 'Processing...' : '➕ Add Suspect'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DatasetManager;
