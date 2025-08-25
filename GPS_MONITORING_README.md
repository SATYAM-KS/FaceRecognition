# GPS Suspect Monitoring System

## Overview
The GPS Suspect Monitoring system is a comprehensive tracking solution that allows law enforcement to monitor suspect locations in real-time using interactive maps and GPS coordinates.

## Features

### 🗺️ Interactive Map
- **Leaflet.js Integration**: High-performance mapping with OpenStreetMap tiles
- **Real-time Updates**: Live tracking of suspect movements
- **Interactive Markers**: Click on markers to view suspect details
- **Path Visualization**: Shows movement patterns between active suspects

### 📍 GPS Tracking
- **Real-time Location**: Updates suspect positions every 5 seconds
- **Distance Calculation**: Shows distance from your current location
- **Movement Simulation**: Demonstrates tracking capabilities with realistic movement patterns
- **User Location**: Get your current GPS coordinates and center the map

### 👥 Suspect Management
- **Status Tracking**: Monitor suspects as Active, Inactive, or Arrested
- **Detailed Information**: View Aadhar numbers, PAN numbers, and criminal records
- **Location History**: Track last known locations and timestamps
- **Add New Suspects**: Dynamically add suspects with random locations

### 🎯 Advanced Features
- **Nearest Suspect Detection**: Automatically identifies the closest active suspect
- **Path Analysis**: Visualize connections between multiple suspects
- **Responsive Design**: Works on desktop, tablet, and mobile devices
- **Real-time Statistics**: Live updates of suspect counts and statuses

## How to Use

### 1. Starting the System
- Navigate to the "🚨 GPS Monitoring" tab
- The system will automatically load with sample suspect data
- The map will center on India with markers for all suspects

### 2. Tracking Suspects
- Click "▶️ Start Tracking" to begin real-time monitoring
- Suspects with "Active" status will move on the map
- Movement updates occur every 5 seconds
- Click "⏹️ Stop Tracking" to pause monitoring

### 3. Adding New Suspects
- Click "➕ Add Suspect" to create a new suspect entry
- New suspects are automatically placed at random locations within India
- They receive random names and identification numbers
- Status is set to "Active" by default

### 4. Managing Suspect Status
- Use the dropdown menu on each suspect card to change status:
  - **Active**: Currently being tracked
  - **Inactive**: Temporarily not tracked
  - **Arrested**: Suspect has been apprehended

### 5. Navigation and Information
- **Center on Suspect**: Click any suspect card to center the map on their location
- **My Location**: Click "📍 My Location" to center the map on your GPS coordinates
- **Marker Details**: Click on map markers to view suspect information
- **Distance Information**: View how far each suspect is from your location

### 6. Map Controls
- **Pan**: Click and drag to move around the map
- **Zoom**: Use mouse wheel or zoom controls
- **Markers**: Click markers for detailed popups
- **Paths**: Red dashed lines show connections between active suspects

## Technical Details

### Dependencies
- **Leaflet.js**: Loaded from CDN for mapping functionality
- **React**: Component-based UI framework
- **Geolocation API**: Browser-based GPS location services

### Data Structure
Each suspect contains:
```javascript
{
  id: unique identifier,
  name: suspect name,
  aadharNumber: Aadhar identification,
  panNumber: PAN identification,
  criminalRecord: criminal history,
  lastKnownLocation: { lat, lng },
  status: "Active" | "Inactive" | "Arrested",
  lastSeen: timestamp,
  distanceFromUser: distance in kilometers
}
```

### GPS Integration
- **Real-time Updates**: Simulated movement for demonstration
- **Distance Calculation**: Uses Haversine formula for accurate Earth distances
- **Coordinate System**: WGS84 (standard GPS coordinates)
- **Update Frequency**: Configurable (currently 5 seconds)

## Sample Data
The system comes pre-loaded with sample suspects:
- **John Doe**: Delhi area (Armed robbery)
- **Jane Smith**: Mumbai area (Fraud)
- **Mike Johnson**: Bangalore area (Drug trafficking)

## Browser Compatibility
- **Chrome**: Full support
- **Firefox**: Full support
- **Safari**: Full support
- **Edge**: Full support
- **Mobile Browsers**: Responsive design with touch support

## Security Features
- **Local Storage**: All data is stored locally in the browser
- **No External APIs**: Map tiles are from OpenStreetMap (public)
- **Privacy**: User location is only used for distance calculations

## Future Enhancements
- **Database Integration**: Connect to law enforcement databases
- **Real GPS Devices**: Integrate with actual tracking devices
- **Alert System**: Notifications when suspects enter restricted areas
- **Historical Data**: Track suspect movement patterns over time
- **Mobile App**: Native mobile application for field officers

## Troubleshooting

### Map Not Loading
- Check internet connection (required for map tiles)
- Ensure JavaScript is enabled
- Try refreshing the page

### Location Not Working
- Grant location permissions to the browser
- Check if GPS is enabled on your device
- Try using a different browser

### Performance Issues
- Reduce update frequency for better performance
- Limit the number of active suspects
- Use on devices with good processing power

## Support
For technical support or feature requests, please refer to the main application documentation or contact the development team.
