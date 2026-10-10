import sys
import math
import random

print("Checking dependencies...")
try:
    import cv2
    import numpy as np
except ImportError:
    print("\n[ERROR] Missing python libraries. Please run the following command to install them:")
    print("        pip install opencv-python numpy")
    sys.exit(1)

# Configuration
width, height = 800, 480
fps = 30
duration = 20  # seconds
total_frames = fps * duration
output_filename = "neurolink_demo_20s.mp4"

print(f"Generating 20-second video ({total_frames} frames)...")

# Initialize Video Writer
fourcc = cv2.VideoWriter_fourcc(*'mp4v')
out = cv2.VideoWriter(output_filename, fourcc, fps, (width, height))

# Setup parameters
ecg_x = list(range(0, 300))
ecg_y = [200] * 300
ecg_points = [0, 0, 0, -15, 30, -5, 0, 0, 0]

tremor_angle = 0.0
hr = 72
flex_angle = 0.0

for frame_idx in range(total_frames):
    # Create blank dark canvas
    frame = np.zeros((height, width, 3), dtype=np.uint8)
    # Fill background with deep gray-blue
    frame[:] = (13, 9, 7) # BGR: #07090d

    # Draw Tech Grid
    grid_size = 30
    for x in range(0, width, grid_size):
        cv2.line(frame, (x, 0), (x, height), (25, 20, 15), 1)
    for y in range(0, height, grid_size):
        cv2.line(frame, (0, y), (width, y), (25, 20, 15), 1)

    # 1. HEADER
    cv2.rectangle(frame, (0, 0), (width, 60), (20, 13, 9), -1) # Dark header
    cv2.line(frame, (0, 60), (width, 60), (40, 30, 20), 1)
    cv2.putText(frame, "NEUROLINK Portal - Simulated Telemetry", (30, 38), 
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (254, 242, 0), 2, cv2.LINE_AA) # Cyan title
    
    # Progress countdown indicator (Top Right)
    time_elapsed = frame_idx / fps
    time_str = f"0:{int(time_elapsed):02d} / 0:20"
    cv2.putText(frame, time_str, (width - 150, 38), 
                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (180, 180, 180), 1, cv2.LINE_AA)

    # 2. QUICK TELEMETRY CARDS (Heart Rate & Steps)
    if frame_idx % 30 == 0:
        hr = 70 + random.randint(0, 8) if time_elapsed < 16 else 142

    # Card 1: Heart Rate
    cv2.rectangle(frame, (30, 80), (220, 150), (28, 20, 15), -1)
    cv2.rectangle(frame, (30, 80), (220, 150), (45, 30, 20), 1)
    cv2.putText(frame, "HEART RATE", (45, 105), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (120, 120, 120), 1, cv2.LINE_AA)
    cv2.putText(frame, f"{hr} BPM", (45, 138), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (128, 255, 0), 2, cv2.LINE_AA) # Emerald

    # Card 2: Spastic Index
    cv2.rectangle(frame, (240, 80), (430, 150), (28, 20, 15), -1)
    cv2.rectangle(frame, (240, 80), (430, 150), (45, 30, 20), 1)
    cv2.putText(frame, "TREMOR RATING", (255, 105), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (120, 120, 120), 1, cv2.LINE_AA)
    
    # Dynamic values based on chapters
    if time_elapsed < 4:
        tremor_str = "CALIBRATING..."
        tremor_color = (255, 255, 255)
    elif time_elapsed < 8:
        tremor_str = "SCANNING FFT..."
        tremor_color = (150, 0, 255) # Pink
    elif time_elapsed < 16:
        tremor_str = "5.8 Hz (MILD)"
        tremor_color = (150, 0, 255)
    else:
        tremor_str = "8.5 Hz (SEVERE)"
        tremor_color = (85, 0, 255) # Flashing alert red-pink

    cv2.putText(frame, tremor_str, (255, 138), cv2.FONT_HERSHEY_SIMPLEX, 0.7, tremor_color, 2, cv2.LINE_AA)

    # 3. GRAPH 1: Live scrolling ECG pulse wave (Middle Left)
    cv2.rectangle(frame, (30, 170), (430, 280), (20, 15, 10), -1)
    cv2.rectangle(frame, (30, 170), (430, 280), (40, 30, 20), 1)
    cv2.putText(frame, "Cardiac ECG Rhythm Feed", (45, 190), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (150, 150, 150), 1, cv2.LINE_AA)
    
    # Scroll wave
    cycle = frame_idx % 40
    new_y = 225
    if cycle < len(ecg_points):
        new_y = 225 + ecg_points[cycle]
    
    ecg_y.pop(0)
    ecg_y.append(new_y)

    for i in range(1, len(ecg_y)):
        x1 = 30 + i
        y1 = int(ecg_y[i-1])
        x2 = 30 + i + 1
        y2 = int(ecg_y[i])
        if x2 < 430:
            cv2.line(frame, (x1, y1), (x2, y2), (128, 255, 0), 1)

    # 4. HAND WIREFRAME MODEL (Right side panel)
    cv2.rectangle(frame, (450, 80), (770, 390), (20, 15, 10), -1)
    cv2.rectangle(frame, (450, 80), (770, 390), (40, 30, 20), 1)
    cv2.putText(frame, "Interactive Glove Flex Model", (465, 105), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (200, 200, 200), 1, cv2.LINE_AA)
    
    # Hand points calculations
    wrist_x, wrist_y = 610, 330
    palm_x, palm_y = 610, 260
    
    # Bending calculation based on timeline chapters
    if time_elapsed < 4:
        flex_angle = (math.sin(frame_idx * 0.15) + 1.0) * 0.4 # Finger flexing up and down
    elif time_elapsed < 8:
        flex_angle = 0.1 # open palm for scan
    elif time_elapsed < 12:
        flex_angle = 0.6 + math.sin(frame_idx * 0.3) * 0.1 # Jittering hand tremor
    elif time_elapsed < 16:
        flex_angle = 0.2 # flat steady
    else:
        flex_angle = 0.8 + math.sin(frame_idx * 0.6) * 0.15 # spastic clench shaking
    
    # Draw wrist and palm box
    cv2.circle(frame, (wrist_x, wrist_y), 8, (162, 0, 255), -1)
    cv2.line(frame, (wrist_x, wrist_y), (palm_x, palm_y), (180, 180, 180), 2)
    
    # Draw 5 digits radiating out
    angles = [-0.6, -0.2, 0.0, 0.2, 0.6]
    lengths = [45, 60, 65, 58, 48]
    
    for idx, base_angle in enumerate(angles):
        # Finger joint 1
        jx1 = int(palm_x + math.sin(base_angle) * 25)
        jy1 = int(palm_y - math.cos(base_angle) * 20)
        cv2.line(frame, (palm_x, palm_y), (jx1, jy1), (180, 180, 180), 2)
        
        # Finger joint 2 (curling in)
        curl = base_angle - (flex_angle * 0.9)
        jx2 = int(jx1 + math.sin(curl) * (lengths[idx] * 0.5))
        jy2 = int(jy1 - math.cos(curl) * (lengths[idx] * 0.5))
        cv2.line(frame, (jx1, jy1), (jx2, jy2), (254, 242, 0), 2) # Cyan active nodes
        
        # Finger tip
        curl2 = curl - (flex_angle * 0.6)
        jx3 = int(jx2 + math.sin(curl2) * (lengths[idx] * 0.5))
        jy3 = int(jy2 - math.cos(curl2) * (lengths[idx] * 0.5))
        cv2.line(frame, (jx2, jy2), (jx3, jy3), (254, 242, 0), 2)
        
        # tip circle
        cv2.circle(frame, (jx3, jy3), 4, (255, 255, 255), -1)

    # 5. SUBTITLES / CAPTIONS BAR (Bottom Panel)
    cv2.rectangle(frame, (30, 410), (770, 460), (10, 8, 5), -1)
    cv2.rectangle(frame, (30, 410), (770, 460), (40, 30, 20), 1)
    
    # Determine caption based on timeline
    if time_elapsed < 4:
        caption = "01. REAL-TIME MOVEMENT MONITORING: Logging digit flexion angles at 120Hz."
    elif time_elapsed < 8:
        caption = "02. AI TREMOR DIAGNOSTICS: Compiling FFT frequency matrix from 9-Axis IMU sensors."
    elif time_elapsed < 12:
        caption = "03. RECOVERY METRICS: Classifies mild spastic tremors at 5.8Hz during training."
    elif time_elapsed < 16:
        caption = "04. CLINICIAN VIEWS: Dr. Sullivan prescription values synchronized via cloud portal."
    else:
        caption = "05. EMERGENCY TELEMETRY WARNING: Caregiver alerts trigger automatically if HR spikes."

    cv2.putText(frame, caption, (45, 440), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1, cv2.LINE_AA)

    # 6. CAREGIVER ALERT FLASH OVERLAY
    if time_elapsed >= 16:
        # Flashes red borders around frame
        if (frame_idx % 10) < 5:
            cv2.rectangle(frame, (10, 10), (width - 10, height - 10), (0, 0, 255), 3)
            cv2.putText(frame, "⚠️ CAREGIVER CRITICAL ALERT SPIKE", (450, 435), 
                        cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 255), 1, cv2.LINE_AA)

    # Progress bar indicator (Bottom of header)
    progress_w = int((frame_idx / total_frames) * width)
    cv2.rectangle(frame, (0, 58), (progress_w, 60), (254, 242, 0), -1)

    # Write frame to video
    out.write(frame)

# Clean up
out.release()
print(f"Video compiled successfully! Saved to: {output_filename}")
