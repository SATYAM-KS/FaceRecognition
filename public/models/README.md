# Face Recognition Models

This directory should contain the required face-api.js models for face detection and recognition.

## Required Models

You need to download the following models from the face-api.js repository:

1. **tiny_face_detector_model-weights_manifest.json** and **tiny_face_detector_model-shard1**
2. **face_landmark_68_model-weights_manifest.json** and **face_landmark_68_model-shard1**
3. **face_recognition_model-weights_manifest.json** and **face_recognition_model-shard1**

## Download Instructions

1. Visit: https://github.com/justadudewhohacks/face-api.js/tree/master/weights
2. Download the three model files mentioned above
3. Place them in this `public/models/` directory

## Alternative: Use CDN

If you prefer not to download the models, you can modify the App.js file to use CDN models:

```javascript
// Replace the local model loading with CDN URLs
await window.faceapi.nets.tinyFaceDetector.loadFromUri('https://justadudewhohacks.github.io/face-api.js/models');
await window.faceapi.nets.faceLandmark68Net.loadFromUri('https://justadudewhohacks.github.io/face-api.js/models');
await window.faceapi.nets.faceRecognitionNet.loadFromUri('https://justadudewhohacks.github.io/face-api.js/models');
```

## Model Sizes

- Tiny Face Detector: ~190KB
- Face Landmark 68: ~1MB
- Face Recognition: ~6MB

Total: ~7.2MB
