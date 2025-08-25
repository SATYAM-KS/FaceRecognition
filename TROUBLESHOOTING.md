# Troubleshooting Guide

## 🚨 App Not Working - Common Issues & Solutions

### 1. **Models Not Loading**
**Symptoms:** App stays on loading screen with "Loading face recognition models..." message

**Solutions:**
- ✅ **Check Model Files**: Ensure all 6 model files are in `public/models/` directory
- ✅ **File Names**: Verify exact file names match:
  - `tiny_face_detector_model-weights_manifest.json`
  - `tiny_face_detector_model-shard1`
  - `face_landmark_68_model-weights_manifest.json`
  - `face_landmark_68_model-shard1`
  - `face_recognition_model-weights_manifest.json`
  - `face_recognition_model-shard1`
- ✅ **File Sizes**: Check file sizes are correct:
  - Tiny Face Detector: ~2.9KB + ~189KB
  - Face Landmark 68: ~7.7KB + ~348KB
  - Face Recognition: ~18KB + ~4.0MB

### 2. **Browser Console Errors**
**Check your browser's Developer Tools (F12) for these errors:**

#### **CORS Error:**
```
Access to fetch at 'file:///...' from origin 'null' has been blocked by CORS policy
```
**Solution:** Run the app with `npm start`, don't open HTML files directly

#### **Model Loading Error:**
```
Failed to load resource: the server responded with a status of 404
```
**Solution:** Check if models are in correct directory and file names are exact

#### **face-api.js Not Found:**
```
Cannot read properties of undefined (reading 'nets')
```
**Solution:** Ensure `face-api.js` is properly imported

### 3. **App Won't Start**
**Symptoms:** `npm start` fails or shows errors

**Solutions:**
```bash
# Clear npm cache
npm cache clean --force

# Delete node_modules and reinstall
rm -rf node_modules package-lock.json
npm install

# Start again
npm start
```

### 4. **Camera Not Working**
**Symptoms:** Webcam button doesn't work or shows permission errors

**Solutions:**
- ✅ **Grant Camera Permissions** when browser prompts
- ✅ **Check Camera Access** in browser settings
- ✅ **Close Other Apps** that might be using the camera
- ✅ **Try Different Browser** (Chrome works best)

### 5. **Performance Issues**
**Symptoms:** App is slow or freezes

**Solutions:**
- ✅ **Close Other Browser Tabs**
- ✅ **Check Device Performance** (needs decent CPU/GPU)
- ✅ **Reduce Video Quality** in browser settings
- ✅ **Use Local Models** instead of CDN (already configured)

## 🔍 **Debug Steps**

### **Step 1: Check Model Files**
```bash
# Navigate to models directory
cd public/models

# List all files with sizes
dir
```

### **Step 2: Test Model Access**
1. Start your app with `npm start`
2. Open `http://localhost:3000/test-models.html` in a new tab
3. Check if all models show ✅

### **Step 3: Check Browser Console**
1. Press `F12` to open Developer Tools
2. Go to `Console` tab
3. Look for red error messages
4. Copy and share any error messages

### **Step 4: Verify App.js Configuration**
Ensure your `src/App.js` has local model paths:
```javascript
await window.faceapi.nets.tinyFaceDetector.loadFromUri('/models');
await window.faceapi.nets.faceLandmark68Net.loadFromUri('/models');
await window.faceapi.nets.faceRecognitionNet.loadFromUri('/models');
```

## 🆘 **Still Not Working?**

### **Quick Fix - Switch Back to CDN:**
If local models continue to fail, temporarily switch back to CDN:

```javascript
// In src/App.js, change back to:
await window.faceapi.nets.tinyFaceDetector.loadFromUri('https://justadudewhohacks.github.io/face-api.js/models');
await window.faceapi.nets.faceLandmark68Net.loadFromUri('https://justadudewhohacks.github.io/face-api.js/models');
await window.faceapi.nets.faceRecognitionNet.loadFromUri('https://justadudewhohacks.github.io/face-api.js/models');
```

### **Alternative - Download Models Again:**
1. Delete `public/models/` directory
2. Re-download models from: https://github.com/justadudewhohacks/face-api.js/tree/master/weights
3. Ensure exact file names and no extra characters

## 📞 **Get Help**

**Share these details:**
1. **Error Message** from browser console
2. **File List** from `public/models/` directory
3. **Browser** and **Version** you're using
4. **Operating System** (Windows/Mac/Linux)
5. **Node.js Version** (`node --version`)

**Common Working Setup:**
- ✅ Windows 10/11
- ✅ Chrome 90+ or Edge 90+
- ✅ Node.js 16+
- ✅ All 6 model files in `public/models/`
- ✅ App started with `npm start`
