// Enhanced storage utility for face recognition dataset
class FaceDatasetStorage {
  constructor() {
    this.storageKey = 'faceRecognitionDataset';
    this.backupKey = 'faceRecognitionDatasetBackup';
    this.version = '1.0';
    this.init();
  }

  async init() {
    // Try to initialize IndexedDB for better storage
    try {
      await this.initIndexedDB();
    } catch (error) {
      console.warn('IndexedDB initialization failed, falling back to localStorage:', error);
    }
  }

  async initIndexedDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('FaceRecognitionDB', 1);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('datasets')) {
          const store = db.createObjectStore('datasets', { keyPath: 'id' });
          store.createIndex('name', 'name', { unique: false });
          store.createIndex('addedAt', 'addedAt', { unique: false });
        }
      };
    });
  }

  // Save dataset with multiple storage methods
  async saveDataset(dataset) {
    try {
      // Primary storage: IndexedDB
      if (this.db) {
        await this.saveToIndexedDB(dataset);
      }
      
      // Secondary storage: localStorage
      this.saveToLocalStorage(dataset);
      
      // Backup storage: localStorage with different key
      this.saveToBackup(dataset);
      
      // Export to file as additional backup
      this.exportToFile(dataset);
      
      console.log('Dataset saved successfully to multiple storage locations');
      return true;
    } catch (error) {
      console.error('Error saving dataset:', error);
      // Fallback to localStorage only
      try {
        this.saveToLocalStorage(dataset);
        return true;
      } catch (fallbackError) {
        console.error('Fallback storage also failed:', fallbackError);
        return false;
      }
    }
  }

  async saveToIndexedDB(dataset) {
    if (!this.db) return;
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['datasets'], 'readwrite');
      const store = transaction.objectStore('datasets');
      
      // Clear existing data
      const clearRequest = store.clear();
      clearRequest.onsuccess = () => {
        // Add new data
        const promises = dataset.map(suspect => {
          return new Promise((resolve, reject) => {
            const request = store.add({
              id: suspect.id,
              name: suspect.name,
              aadharNumber: suspect.aadharNumber,
              panNumber: suspect.panNumber,
              criminalRecord: suspect.criminalRecord,
              image: suspect.image || suspect.primaryImage, // Backward compatibility
              primaryImage: suspect.primaryImage,
              images: suspect.images,
              descriptor: suspect.descriptor, // Backward compatibility
              descriptors: suspect.descriptors,
              // GPS Location data
              lastKnownLocation: suspect.lastKnownLocation || null,
              locationHistory: suspect.locationHistory || [],
              // Status tracking
              status: suspect.status || 'Active',
              lastSeen: suspect.lastSeen || suspect.addedAt,
              addedAt: suspect.addedAt,
              version: this.version,
              lastUpdated: new Date().toISOString()
            });
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
          });
        });
        
        Promise.all(promises)
          .then(() => resolve())
          .catch(reject);
      };
      clearRequest.onerror = () => reject(clearRequest.error);
    });
  }

  saveToLocalStorage(dataset) {
    try {
      const dataToStore = {
        dataset: dataset,
        version: this.version,
        lastUpdated: new Date().toISOString(),
        metadata: {
          totalSuspects: dataset.length,
          storageMethod: 'localStorage'
        }
      };
      localStorage.setItem(this.storageKey, JSON.stringify(dataToStore));
    } catch (error) {
      console.error('Error saving to localStorage:', error);
      throw error;
    }
  }

  saveToBackup(dataset) {
    try {
      const backupData = {
        dataset: dataset,
        version: this.version,
        lastUpdated: new Date().toISOString(),
        backupType: 'manual'
      };
      localStorage.setItem(this.backupKey, JSON.stringify(backupData));
    } catch (error) {
      console.warn('Backup storage failed:', error);
    }
  }

  exportToFile(dataset) {
    try {
      const exportData = {
        dataset: dataset,
        version: this.version,
        exportedAt: new Date().toISOString(),
        format: 'JSON'
      };
      
      const dataStr = JSON.stringify(exportData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      
      // Create download link
      const link = document.createElement('a');
      link.href = URL.createObjectURL(dataBlob);
      link.download = `face-dataset-${new Date().toISOString().split('T')[0]}.json`;
      link.style.display = 'none';
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      console.log('Dataset exported to file successfully');
    } catch (error) {
      console.warn('File export failed:', error);
    }
  }

  // Load dataset with multiple storage methods
  async loadDataset() {
    try {
      // Try IndexedDB first
      if (this.db) {
        const indexedDBData = await this.loadFromIndexedDB();
        if (indexedDBData && indexedDBData.length > 0) {
          console.log('Dataset loaded from IndexedDB');
          return indexedDBData;
        }
      }
      
      // Try localStorage
      const localStorageData = this.loadFromLocalStorage();
      if (localStorageData && localStorageData.length > 0) {
        console.log('Dataset loaded from localStorage');
        return localStorageData;
      }
      
      // Try backup
      const backupData = this.loadFromBackup();
      if (backupData && backupData.length > 0) {
        console.log('Dataset loaded from backup');
        return backupData;
      }
      
      console.log('No dataset found, starting with empty dataset');
      return [];
    } catch (error) {
      console.error('Error loading dataset:', error);
      return [];
    }
  }

  async loadFromIndexedDB() {
    if (!this.db) return null;
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['datasets'], 'readonly');
      const store = transaction.objectStore('datasets');
      const request = store.getAll();
      
      request.onsuccess = () => {
        const data = request.result;
        if (data && data.length > 0) {
          // Sort by addedAt to maintain order
          const sortedData = data.sort((a, b) => new Date(a.addedAt) - new Date(b.addedAt));
          resolve(sortedData);
        } else {
          resolve(null);
        }
      };
      
      request.onerror = () => reject(request.error);
    });
  }

  loadFromLocalStorage() {
    try {
      const stored = localStorage.getItem(this.storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.dataset && Array.isArray(parsed.dataset)) {
          return parsed.dataset;
        }
      }
      return null;
    } catch (error) {
      console.error('Error loading from localStorage:', error);
      return null;
    }
  }

  loadFromBackup() {
    try {
      const stored = localStorage.getItem(this.backupKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.dataset && Array.isArray(parsed.dataset)) {
          return parsed.dataset;
        }
      }
      return null;
    } catch (error) {
      console.error('Error loading from backup:', error);
      return null;
    }
  }

  // Import dataset from file
  async importFromFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (event) => {
        try {
          const importedData = JSON.parse(event.target.result);
          
          if (importedData.dataset && Array.isArray(importedData.dataset)) {
            // Validate imported data with backward compatibility
            const validatedData = importedData.dataset.filter(suspect => 
              suspect.id && suspect.name && 
              (suspect.descriptor || suspect.descriptors) && suspect.addedAt
            );
            
            if (validatedData.length > 0) {
              resolve(validatedData);
            } else {
              reject(new Error('No valid data found in imported file'));
            }
          } else {
            reject(new Error('Invalid file format'));
          }
        } catch (error) {
          reject(new Error('Error parsing imported file'));
        }
      };
      
      reader.onerror = () => reject(new Error('Error reading file'));
      reader.readAsText(file);
    });
  }

  // Get storage statistics
  getStorageStats() {
    try {
      const stats = {
        localStorage: {
          available: true,
          size: 0,
          used: 0
        },
        indexedDB: {
          available: !!this.db,
          size: 0
        },
        backup: {
          available: true,
          size: 0
        }
      };

      // Calculate localStorage usage
      try {
        const stored = localStorage.getItem(this.storageKey);
        if (stored) {
          stats.localStorage.used = new Blob([stored]).size;
        }
        stats.localStorage.size = 5 * 1024 * 1024; // 5MB typical limit
      } catch (error) {
        stats.localStorage.available = false;
      }

      // Calculate backup usage
      try {
        const backup = localStorage.getItem(this.backupKey);
        if (backup) {
          stats.backup.size = new Blob([backup]).size;
        }
      } catch (error) {
        stats.backup.available = false;
      }

      return stats;
    } catch (error) {
      console.error('Error getting storage stats:', error);
      return null;
    }
  }

  // Update suspect location
  async updateSuspectLocation(suspectId, newLocation, status = null) {
    try {
      const dataset = await this.loadDataset();
      const suspectIndex = dataset.findIndex(s => s.id === suspectId);
      
      if (suspectIndex === -1) {
        throw new Error('Suspect not found');
      }

      const suspect = dataset[suspectIndex];
      const timestamp = new Date().toISOString();
      
      // Update location data
      suspect.lastKnownLocation = newLocation;
      suspect.lastSeen = timestamp;
      
      // Add to location history
      if (!suspect.locationHistory) {
        suspect.locationHistory = [];
      }
      suspect.locationHistory.push({
        location: newLocation,
        timestamp: timestamp,
        status: status || suspect.status
      });
      
      // Keep only last 50 location entries to prevent excessive storage
      if (suspect.locationHistory.length > 50) {
        suspect.locationHistory = suspect.locationHistory.slice(-50);
      }
      
      // Update status if provided
      if (status) {
        suspect.status = status;
      }
      
      // Save updated dataset
      await this.saveDataset(dataset);
      return true;
    } catch (error) {
      console.error('Error updating suspect location:', error);
      return false;
    }
  }

  // Get suspects by status
  async getSuspectsByStatus(status) {
    try {
      const dataset = await this.loadDataset();
      return dataset.filter(suspect => suspect.status === status);
    } catch (error) {
      console.error('Error getting suspects by status:', error);
      return [];
    }
  }

  // Get suspect location history
  async getSuspectLocationHistory(suspectId) {
    try {
      const dataset = await this.loadDataset();
      const suspect = dataset.find(s => s.id === suspectId);
      return suspect ? suspect.locationHistory || [] : [];
    } catch (error) {
      console.error('Error getting suspect location history:', error);
      return [];
    }
  }

  // Clear all storage
  async clearAllStorage() {
    try {
      // Clear IndexedDB
      if (this.db) {
        const transaction = this.db.transaction(['datasets'], 'readwrite');
        const store = transaction.objectStore('datasets');
        await new Promise((resolve, reject) => {
          const request = store.clear();
          request.onsuccess = () => resolve();
          request.onerror = () => reject(request.error);
        });
      }
      
      // Clear localStorage
      localStorage.removeItem(this.storageKey);
      localStorage.removeItem(this.backupKey);
      
      console.log('All storage cleared successfully');
      return true;
    } catch (error) {
      console.error('Error clearing storage:', error);
      return false;
    }
  }
}

// Create and export a singleton instance
const faceDatasetStorage = new FaceDatasetStorage();
export default faceDatasetStorage;
