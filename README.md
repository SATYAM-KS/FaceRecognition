# Face Recognition App

A real-time face recognition application built with React and face-api.js that can identify suspects from a webcam feed using a stored dataset of face images.

## Features

### 🎯 **Core Functionality**
- **Live Face Detection**: Real-time face detection using webcam
- **Face Recognition**: Identify known suspects from the dataset
- **Dataset Management**: Add, remove, and manage suspect data
- **Webcam Integration**: Access and control device camera

### 💾 **Enhanced Data Persistence**
- **Multi-Storage System**: Uses IndexedDB as primary storage with localStorage fallback
- **Automatic Backups**: Creates multiple backup copies of your dataset
- **File Export/Import**: Export dataset to JSON files and import from them
- **Cross-Session Persistence**: Data survives browser restarts and app closures
- **Storage Statistics**: Monitor storage usage and health

### 🎨 **Modern UI Design**
- Clean, minimalist interface with white background
- Red accent colors for primary elements
- Responsive design for mobile and desktop
- Intuitive controls and visual feedback

## Tech Stack

- **Frontend**: React 18.x with Hooks
- **Face Recognition**: face-api.js (TensorFlow.js-based)
- **Storage**: IndexedDB + localStorage + File System
- **Styling**: CSS3 with modern design principles
- **Build Tool**: Create React App

## Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd face5
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Download face-api.js models**:
   - Create a `public/models/` directory
   - Download the required model files:
     - `tiny_face_detector_model-weights_manifest.json` + `tiny_face_detector_model-shard1.bin`
     - `face_landmark_68_model-weights_manifest.json` + `face_landmark_68_model-shard1.bin`
     - `face_recognition_model-weights_manifest.json` + `face_recognition_model-shard1.bin`

4. **Start the development server**:
   ```bash
   npm start
   ```

## Usage

### Adding Suspects to Dataset
1. Go to the "Dataset Manager" tab
2. Enter the suspect's name
3. Upload a clear image with one face
4. The app will automatically detect and process the face
5. Click "Add to Dataset" to save

### Live Face Recognition
1. Go to the "Face Recognition" tab
2. Click "Start CCTV" to begin webcam feed
3. The app will detect faces and attempt recognition
4. Recognized suspects will be displayed with confidence scores
5. Click "Stop CCTV" to end the session

### Data Management
- **Export**: Download your dataset as a JSON file for backup
- **Import**: Load previously exported datasets
- **Clear All**: Remove all data from the system
- **Storage Info**: Monitor storage health and usage

## Storage System

### Primary Storage: IndexedDB
- Large storage capacity (typically 50MB+)
- Fast read/write operations
- Structured data storage
- Automatic fallback to localStorage if unavailable

### Backup Storage: localStorage
- Secondary storage location
- Automatic backup creation
- Fallback for older browsers
- Limited capacity (typically 5-10MB)

### File Export/Import
- JSON format for portability
- Automatic file naming with timestamps
- Data validation on import
- Merge functionality for combining datasets

### Data Persistence Features
- **Automatic Backups**: Every save operation creates multiple copies
- **Version Control**: Tracks data format versions
- **Metadata Storage**: Stores timestamps and usage statistics
- **Error Recovery**: Graceful fallback between storage methods

## Model Files

The app requires these face-api.js model files in the `public/models/` directory:

```
public/models/
├── tiny_face_detector_model-weights_manifest.json
├── tiny_face_detector_model-shard1.bin
├── face_landmark_68_model-weights_manifest.json
├── face_landmark_68_model-shard1.bin
├── face_recognition_model-weights_manifest.json
└── face_recognition_model-shard1.bin
```

## Troubleshooting

### Common Issues

1. **Models Not Loading**:
   - Check that all model files are in `public/models/`
   - Ensure file names match exactly (including .bin extensions)
   - Try refreshing the page

2. **Webcam Not Working**:
   - Grant camera permissions in your browser
   - Check if another app is using the camera
   - Try a different browser

3. **Storage Issues**:
   - Check browser storage permissions
   - Clear browser cache and try again
   - Use the export feature to backup data

4. **Face Recognition Accuracy**:
   - Use clear, well-lit images for the dataset
   - Ensure only one face per image
   - Try different angles and lighting conditions

### Debug Tools

- **Model Test**: Visit `/test-models.html` to verify model accessibility
- **Console Logs**: Check browser console for detailed error messages
- **Storage Stats**: Monitor storage health in the Dataset Manager

## Browser Compatibility

- **Chrome**: Full support (recommended)
- **Firefox**: Full support
- **Safari**: Full support
- **Edge**: Full support
- **Mobile Browsers**: Limited support (camera access may vary)

## Performance Tips

1. **Dataset Size**: Keep dataset under 100 suspects for optimal performance
2. **Image Quality**: Use images around 640x480 pixels
3. **Processing Interval**: Recognition runs every 1 second by default
4. **Storage Cleanup**: Regularly export and clear old data

## Security & Privacy

- **Local Processing**: All face recognition happens in your browser
- **No Cloud Storage**: Data never leaves your device
- **User Control**: You control what data is stored and when
- **Browser Security**: Follows standard web security practices

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review browser console for errors
3. Ensure all model files are properly downloaded
4. Try the test tools provided

---

**Note**: This app requires a modern browser with WebRTC support and sufficient storage capacity for optimal performance.
