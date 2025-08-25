// Debug script for model loading issues
// Run this in browser console to diagnose problems

console.log('🔍 Starting model debugging...');

async function debugModels() {
  try {
    console.log('1️⃣ Testing if face-api.js is loaded...');
    if (typeof window.faceapi === 'undefined') {
      console.error('❌ face-api.js is not loaded!');
      return;
    }
    console.log('✅ face-api.js is loaded');

    console.log('2️⃣ Testing model file accessibility...');
    
    // Test each model file individually
    const modelTests = [
      {
        name: 'Tiny Face Detector Manifest',
        url: '/models/tiny_face_detector_model-weights_manifest.json'
      },
      {
        name: 'Tiny Face Detector Shard',
        url: '/models/tiny_face_detector_model-shard1'
      },
      {
        name: 'Face Landmark 68 Manifest',
        url: '/models/face_landmark_68_model-weights_manifest.json'
      },
      {
        name: 'Face Landmark 68 Shard',
        url: '/models/face_landmark_68_model-shard1'
      },
      {
        name: 'Face Recognition Manifest',
        url: '/models/face_recognition_model-weights_manifest.json'
      },
      {
        name: 'Face Recognition Shard',
        url: '/models/face_recognition_model-shard1'
      }
    ];

    for (const test of modelTests) {
      try {
        const response = await fetch(test.url);
        if (response.ok) {
          console.log(`✅ ${test.name}: Accessible (${response.status})`);
        } else {
          console.error(`❌ ${test.name}: HTTP ${response.status} - ${response.statusText}`);
        }
      } catch (error) {
        console.error(`❌ ${test.name}: Network error - ${error.message}`);
      }
    }

    console.log('3️⃣ Testing model loading...');
    
    try {
      console.log('Loading Tiny Face Detector...');
      await window.faceapi.nets.tinyFaceDetector.loadFromUri('/models');
      console.log('✅ Tiny Face Detector loaded successfully');
    } catch (error) {
      console.error('❌ Tiny Face Detector failed:', error.message);
    }

    try {
      console.log('Loading Face Landmark 68...');
      await window.faceapi.nets.faceLandmark68Net.loadFromUri('/models');
      console.log('✅ Face Landmark 68 loaded successfully');
    } catch (error) {
      console.error('❌ Face Landmark 68 failed:', error.message);
    }

    try {
      console.log('Loading Face Recognition...');
      await window.faceapi.nets.faceRecognitionNet.loadFromUri('/models');
      console.log('✅ Face Recognition loaded successfully');
    } catch (error) {
      console.error('❌ Face Recognition failed:', error.message);
    }

  } catch (error) {
    console.error('❌ Debug failed:', error);
  }
}

// Run the debug function
debugModels();

console.log('📋 Copy this output and share it for troubleshooting');
