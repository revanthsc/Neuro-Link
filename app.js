/* ==========================================================================
   NEUROLINK ENGINE - ADVANCED CLINICAL & INTERACTIVE SYSTEM
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // ----------------------------------------------------------------------
    // 1. EXTENDED STATE DEFINITIONS
    // ----------------------------------------------------------------------
    const state = {
        currentMode: 'landing', // 'landing' or 'app'
        activeTab: 'dash', // 'dash', 'workouts', 'gestures', 'devices', 'profile', 'clinician'
        persona: 'patient', // 'patient' or 'clinician'
        deviceConnected: true,
        devices: [
            { id: 'glove', name: 'NeuroGlove Pro X', type: 'Glove Sensor', address: '00:1A:7D:DA:71:11', battery: 85, connected: true },
            { id: 'band', name: 'NeuroBand v2', type: 'Bio-Telemetry', address: '00:1A:7D:DA:71:22', battery: 92, connected: true }
        ],
        flexSensors: { thumb: 20, index: 45, middle: 12, ring: 30, pinky: 18 },
        gripStrength: 24.5,
        heartRate: 72,
        temperature: 36.5,
        accel: { x: 0.40, y: 0.14, z: 0.12 },
        gyro: { x: -20.9, y: 22.6, z: 26.2 },
        
        // Custom Gestures
        gestures: [
            { id: 'g1', name: 'Swipe Right', action: 'Next Slide', accuracy: 96, active: true, count: 342 },
            { id: 'g2', name: 'Fist Clench', action: 'Pause/Play Media', accuracy: 94, active: true, count: 218 },
            { id: 'g3', name: 'Wave', action: 'Answer Call', accuracy: 89, active: true, count: 156 }
        ],

        // 🧠 AI Tremor Classification
        tremor: {
            scanning: false,
            hz: 0.0,
            severity: 'None',
            status: 'NORMAL',
            type: 'N/A'
        },

        // 🔔 Therapy & Medication Reminders
        reminders: [
            { id: 1, name: 'Anti-spasticity Pill', time: '09:00', active: true },
            { id: 2, name: 'Finger Flex Session', time: '14:00', active: true }
        ],

        // 🎮 Neural Pong Game State
        game: {
            running: false,
            score: 0,
            level: 1,
            highscore: parseInt(localStorage.getItem('neurolink_highscore') || '0'),
            ball: { x: 150, y: 75, dx: 2, dy: 1.5, r: 4 },
            paddle: { y: 50, h: 35, w: 6 }
        },

        // Active Therapy Session
        activeSession: {
            active: false,
            progId: null,
            timer: 0,
            interval: null,
            targetFinger: 'index',
            targetValue: 45,
            targetName: 'INDEX PINCH (45% FLEX)',
            matchAccuracy: 0
        },

        // Gesture Calibration helper
        calibration: {
            step: 1,
            countdown: 3,
            tempFlex: {}
        },

        // Doctor's prescribed values (Updates AI Plan card on Save)
        prescriptions: {
            routine: 'finger-op',
            routineName: 'Finger Opposition Therapy',
            notes: 'Based on clinical telemetry, prioritize Thumb/Index opposition reps. Keep forearm steady.'
        }
    };

    // ----------------------------------------------------------------------
    // 2. DOM ELEMENT REFERENCES
    // ----------------------------------------------------------------------
    const body = document.body;
    const launchPortalBtn = document.getElementById('launch-portal-btn');
    const heroLaunchBtn = document.getElementById('hero-launch-btn');
    const ctaLaunchBtn = document.getElementById('cta-launch-btn');
    const exitPortalBtn = document.getElementById('exit-portal-btn');
    const appPortal = document.getElementById('app-portal');
    const landingHeader = document.getElementById('landing-header');
    const landingContent = document.getElementById('landing-content');
    const landingFooter = document.getElementById('landing-footer');

    // Navigation and Workspace Header
    const navItems = document.querySelectorAll('.nav-item');
    const tabPanes = document.querySelectorAll('.app-workspace .tab-pane');
    const workspaceTitle = document.getElementById('workspace-title');
    const hudDeviceBadge = document.getElementById('hud-device-badge');
    const menuDeviceDot = document.getElementById('menu-device-dot');

    // Persona & Warning Elements
    const portalPersonaToggle = document.getElementById('portal-persona-toggle');
    const personaBadge = document.getElementById('persona-badge');
    const caregiverAlertBanner = document.getElementById('caregiver-alert-banner');
    const caregiverAlertMsg = document.getElementById('caregiver-alert-msg');
    const dismissAlertBtn = document.getElementById('dismiss-alert-btn');
    const patientSidebarNav = document.getElementById('patient-sidebar-nav');

    // Testing Trigger Buttons
    const btnPulseAlert = document.getElementById('btn-trigger-pulse-alert');
    const btnTremorAlert = document.getElementById('btn-trigger-tremor-alert');

    // Telemetry display elements
    const hrVal = document.getElementById('telemetry-hr');
    const tempVal = document.getElementById('telemetry-temp');
    const accelX = document.getElementById('imu-accel-x');
    const accelY = document.getElementById('imu-accel-y');
    const accelZ = document.getElementById('imu-accel-z');
    const gyroX = document.getElementById('imu-gyro-x');
    const gyroY = document.getElementById('imu-gyro-y');
    const gyroZ = document.getElementById('imu-gyro-z');
    const detectedGestureText = document.getElementById('detected-gesture-text');
    const detectedGestureConfidence = document.getElementById('detected-gesture-confidence');
    const valGestureConfidencePct = document.getElementById('val-gesture-confidence-pct');

    // Sliders & Digit control
    const sliders = {
        thumb: document.getElementById('slider-flex-thumb'),
        index: document.getElementById('slider-flex-index'),
        middle: document.getElementById('slider-flex-middle'),
        ring: document.getElementById('slider-flex-ring'),
        pinky: document.getElementById('slider-flex-pinky')
    };
    const sliderVals = {
        thumb: document.getElementById('val-flex-thumb'),
        index: document.getElementById('val-flex-index'),
        middle: document.getElementById('val-flex-middle'),
        ring: document.getElementById('val-flex-ring'),
        pinky: document.getElementById('val-flex-pinky')
    };
    const sliderTracks = {
        thumb: document.getElementById('track-flex-thumb'),
        index: document.getElementById('track-flex-index'),
        middle: document.getElementById('track-flex-middle'),
        ring: document.getElementById('track-flex-ring'),
        pinky: document.getElementById('track-flex-pinky')
    };
    const valGripStrength = document.getElementById('val-grip-strength');
    const barGripStrength = document.getElementById('bar-grip-strength');

    // SVG Hand Nodes for Real-time rendering
    const svgDigits = {
        thumb: document.getElementById('glove-digit-thumb'),
        index: document.getElementById('glove-digit-index'),
        middle: document.getElementById('glove-digit-middle'),
        ring: document.getElementById('glove-digit-ring'),
        pinky: document.getElementById('glove-digit-pinky')
    };

    // 🧠 AI Tremor Elements
    const btnRunTremorScan = document.getElementById('btn-run-tremor-scan');
    const tremorStatusText = document.getElementById('tremor-status-text');
    const tremorHzText = document.getElementById('tremor-hz-text');
    const tremorSeverityText = document.getElementById('tremor-severity-text');
    const tremorTypeText = document.getElementById('tremor-type-text');
    const canvasTremor = document.getElementById('canvas-tremor-graph');
    const ctxTremor = canvasTremor.getContext('2d');

    // 🎯 AI Personalized Card recommendation
    const aiPlanRecommendation = document.getElementById('ai-plan-recommendation');

    // 🔔 Reminders Elements
    const reminderBellBtn = document.getElementById('reminder-bell-btn');
    const reminderDropdownPanel = document.getElementById('reminder-dropdown-panel');
    const reminderListContainer = document.getElementById('reminder-list-container');
    const reminderCountBadge = document.getElementById('reminder-count');
    const remNameInput = document.getElementById('rem-name-input');
    const remTimeInput = document.getElementById('rem-time-input');
    const btnAddReminder = document.getElementById('btn-add-reminder');

    // 🎮 Neural Pong Elements
    const canvasPong = document.getElementById('canvas-neural-pong');
    const ctxPong = canvasPong.getContext('2d');
    const btnStartGame = document.getElementById('btn-start-game');
    const gameStartScreen = document.getElementById('game-start-screen');
    const gameScoreBadge = document.getElementById('game-score-badge');
    const gameLevelText = document.getElementById('game-level');
    const gameHighscoreText = document.getElementById('game-highscore');

    // 👨‍⚕️ Clinician Tab elements
    const patientDirectoryCards = document.querySelectorAll('.patient-roster-card');
    const clinicalPatientName = document.getElementById('clinical-patient-name');
    const clinicalPatientStatus = document.getElementById('clinical-patient-status');
    const clinicalRomVal = document.getElementById('clinical-rom-val');
    const clinicalGripVal = document.getElementById('clinical-grip-val');
    const clinicalTremorVal = document.getElementById('clinical-tremor-val');
    const prescribeWorkoutSelect = document.getElementById('prescribe-workout-select');
    const prescribeDoctorMessage = document.getElementById('prescribe-doctor-message');
    const btnSavePrescription = document.getElementById('btn-save-prescription');

    // 📋 Printable PDF modal report
    const btnGenerateReport = document.getElementById('btn-generate-report');
    const reportModal = document.getElementById('report-modal');
    const repTremorVal = document.getElementById('rep-tremor-val');
    const repPrescriptionName = document.getElementById('rep-prescription-name');
    const repPrescriptionNotes = document.getElementById('rep-prescription-notes');
    const reportCloseBtn = document.getElementById('report-close-btn');
    const reportPrintBtn = document.getElementById('report-print-btn');

    // 🤖 NeuroBot Assistant elements
    const neurobotToggleBtn = document.getElementById('neurobot-toggle-btn');
    const neurobotChatDrawer = document.getElementById('neurobot-chat-drawer');
    const neurobotChatMessages = document.getElementById('neurobot-chat-messages');
    const chatInput = document.getElementById('chat-input');
    const chatSendBtn = document.getElementById('chat-send-btn');
    const chatPromptBtns = document.querySelectorAll('.chat-prompt-btn');

    // Rehab active elements
    const startTherapyBtns = document.querySelectorAll('.start-therapy-btn');
    const sessionIdleWidget = document.getElementById('rehab-session-idle');
    const sessionActiveWidget = document.getElementById('rehab-session-active');
    const activeSessionTitle = document.getElementById('active-session-title');
    const sessionTimerText = document.getElementById('session-timer-text');
    const sessionTargetText = document.getElementById('session-target-text');
    const sessionAccuracyVal = document.getElementById('session-accuracy-val');
    const accuracyCircleProgress = document.getElementById('accuracy-circle-progress');
    const accuracyCirclePct = document.getElementById('accuracy-circle-pct');
    const cancelSessionBtn = document.getElementById('cancel-session-btn');

    // Gestures list calibration elements
    const gesturesListContainer = document.getElementById('gestures-list-container');
    const btnOpenCalibration = document.getElementById('btn-open-calibration');
    const calibrationIdle = document.getElementById('calibration-idle');
    const calibrationRunning = document.getElementById('calibration-running');
    const calStep1 = document.getElementById('cal-step-1');
    const calStep2 = document.getElementById('cal-step-2');
    const calStep3 = document.getElementById('cal-step-3');
    const calFormSection = document.getElementById('cal-form-section');
    const calHoldSection = document.getElementById('cal-hold-section');
    const calSuccessSection = document.getElementById('cal-success-section');
    const newGestureNameInput = document.getElementById('new-gesture-name');
    const newGestureActionSelect = document.getElementById('new-gesture-action');
    const startRecordingBtn = document.getElementById('start-recording-btn');
    const calCountdownText = document.getElementById('cal-countdown');
    const calProgressFill = document.getElementById('cal-progress-fill');
    const calFlexSummary = document.getElementById('cal-flex-summary');
    const completeCalibrationBtn = document.getElementById('complete-calibration-btn');

    // Device scanner references
    const pairedDevicesContainer = document.getElementById('paired-devices-container');
    const btnScanDevices = document.getElementById('btn-scan-devices');
    const scanLoadingIndicator = document.getElementById('scan-loading-indicator');
    const scannedDevicesList = document.getElementById('scanned-devices-list');
    const scanEmptyState = document.getElementById('scan-empty-state');

    // Settings elements
    const therapistEmailInput = document.getElementById('therapist-email');
    const btnExportData = document.getElementById('btn-export-data');
    const settingHaptic = document.getElementById('setting-haptic');
    const settingAutosync = document.getElementById('setting-autosync');
    const settingTelemetry = document.getElementById('setting-telemetry');

    // Header actions
    const globalModal = document.getElementById('global-modal');
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');
    const modalCloseBtn = document.getElementById('modal-close-btn');
    const headerSyncBtn = document.getElementById('header-sync-btn');


    // ----------------------------------------------------------------------
    // 3. LAUNCH PORTAL ROUTER & PERSONA SWAP
    // ----------------------------------------------------------------------
    function enterAppMode() {
        state.currentMode = 'app';
        body.classList.remove('landing-mode');
        body.classList.add('app-mode');
        
        landingHeader.classList.add('hidden');
        landingContent.classList.add('hidden');
        landingFooter.classList.add('hidden');
        appPortal.classList.remove('hidden');
        
        renderGesturesList();
        renderPairedDevices();
        renderRemindersList();
        updateDigitFlexRender();
        startECGVisualizer();
        startTremorVisualizer();
        initHotspots();
        
        gameHighscoreText.textContent = state.game.highscore;
    }

    function exitAppMode() {
        state.currentMode = 'landing';
        body.classList.remove('app-mode');
        body.classList.add('landing-mode');
        
        landingHeader.classList.remove('hidden');
        landingContent.classList.remove('hidden');
        landingFooter.classList.remove('hidden');
        appPortal.classList.add('hidden');
        
        if (state.activeSession.active) cancelActiveTherapy();
        state.game.running = false;
    }

    // Toggle Patient View vs Doctor View
    portalPersonaToggle.addEventListener('click', () => {
        if (state.persona === 'patient') {
            // Swap to clinician
            state.persona = 'clinician';
            personaBadge.textContent = 'CLINICIAN';
            personaBadge.className = 'badge badge-green font-mono';
            portalPersonaToggle.innerHTML = `<span class="badge badge-cyan font-mono" id="persona-badge">CLINICIAN</span> Switch to Patient View`;
            
            // Switch tabs
            navItems.forEach(n => n.classList.remove('active'));
            tabPanes.forEach(pane => pane.classList.add('hidden'));
            
            document.getElementById('tab-clinician').classList.remove('hidden');
            workspaceTitle.textContent = 'Clinician Portal - Diagnostic Center';
            state.activeTab = 'clinician';
            
            patientSidebarNav.classList.add('hidden');
            loadClinicalPatientData('p1');
        } else {
            // Swap to patient
            state.persona = 'patient';
            personaBadge.textContent = 'PATIENT';
            personaBadge.className = 'badge badge-violet font-mono';
            portalPersonaToggle.innerHTML = `<span class="badge badge-violet font-mono" id="persona-badge">PATIENT</span> Switch to Therapist View`;
            
            patientSidebarNav.classList.remove('hidden');
            
            // Activate first nav tab
            const firstNav = navItems[0];
            firstNav.click();
        }
    });

    launchPortalBtn.addEventListener('click', enterAppMode);
    heroLaunchBtn.addEventListener('click', enterAppMode);
    ctaLaunchBtn.addEventListener('click', enterAppMode);
    exitPortalBtn.addEventListener('click', exitAppMode);


    // ----------------------------------------------------------------------
    // 4. PORTAL TABS SWITCHING
    // ----------------------------------------------------------------------
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const target = item.getAttribute('data-target');
            if (!target) return;

            navItems.forEach(n => n.classList.remove('active'));
            item.classList.add('active');

            tabPanes.forEach(pane => pane.classList.add('hidden'));

            const currentPane = document.getElementById(`tab-${target}`);
            if (currentPane) currentPane.classList.remove('hidden');

            const labels = {
                dash: 'Client Dashboard',
                workouts: 'Neurological Rehabilitation',
                gestures: 'Smart Gesture Mapping',
                devices: 'Bluetooth Transceiver Hub',
                profile: 'Application Settings'
            };
            workspaceTitle.textContent = labels[target] || 'Client Dashboard';
            state.activeTab = target;
        });
    });


    // ----------------------------------------------------------------------
    // 5. 📊 REAL-TIME SVG HAND VISUALIZER (ROTATION MOVEMENT MONITORING)
    // ----------------------------------------------------------------------
    function updateDigitFlexRender() {
        // Bend SVG finger nodes based on current state values.
        // For Index, Middle, Ring, Pinky, rotation rotates them inwards (Curling)
        // Adjust angles to look visually natural.
        if (svgDigits.thumb) {
            // Thumb bends outwards/inwards (rotate between -5 and -35 deg)
            const angle = 5 + (state.flexSensors.thumb * 0.3);
            svgDigits.thumb.style.transform = `rotate(-${angle}deg)`;
        }
        if (svgDigits.index) {
            const angle = state.flexSensors.index * 0.65;
            svgDigits.index.style.transform = `rotate(-${angle}deg)`;
        }
        if (svgDigits.middle) {
            const angle = state.flexSensors.middle * 0.65;
            svgDigits.middle.style.transform = `rotate(-${angle}deg)`;
        }
        if (svgDigits.ring) {
            const angle = state.flexSensors.ring * 0.65;
            svgDigits.ring.style.transform = `rotate(-${angle}deg)`;
        }
        if (svgDigits.pinky) {
            const angle = state.flexSensors.pinky * 0.65;
            svgDigits.pinky.style.transform = `rotate(-${angle}deg)`;
        }
    }


    // ----------------------------------------------------------------------
    // 6. 🧠 AI TREMOR SCANNER (ACCELEROMETER/GYROSCOPE FFT DECAY DIAGNOSTICS)
    // ----------------------------------------------------------------------
    let tremorAngle = 0;
    
    function startTremorVisualizer() {
        function drawTremorGraph() {
            if (state.currentMode !== 'app' || state.activeTab !== 'dash') {
                requestAnimationFrame(drawTremorGraph);
                return;
            }

            ctxTremor.fillStyle = '#0f141c';
            ctxTremor.fillRect(0, 0, canvasTremor.width, canvasTremor.height);
            ctxTremor.strokeStyle = state.tremor.scanning ? 'var(--pink)' : 'var(--cyan)';
            ctxTremor.lineWidth = 1;

            ctxTremor.beginPath();
            let yBase = 42;

            for (let x = 0; x < canvasTremor.width; x++) {
                let y = yBase;
                
                if (state.tremor.scanning) {
                    // Fast chaotic spastic noise during diagnosis scan
                    y += Math.sin(x * 0.4 + tremorAngle) * (12 + Math.random() * 8);
                } else if (state.tremor.severity === 'Severe') {
                    // Persistent high amplitude waves for severe tremor alert
                    y += Math.sin(x * 0.3 + tremorAngle) * 15 + (Math.random() * 3);
                } else if (state.tremor.severity === 'Mild') {
                    // Minor fluttering
                    y += Math.sin(x * 0.15 + tremorAngle) * 3 + (Math.random() * 1.5);
                } else {
                    // Near flat stable signal
                    y += (Math.random() - 0.5) * 1.5;
                }

                if (x === 0) ctxTremor.moveTo(x, y);
                else ctxTremor.lineTo(x, y);
            }
            ctxTremor.stroke();
            
            tremorAngle += state.tremor.scanning ? 0.9 : 0.1;
            requestAnimationFrame(drawTremorGraph);
        }
        drawTremorGraph();
    }

    btnRunTremorScan.addEventListener('click', () => {
        if (state.tremor.scanning) return;

        state.tremor.scanning = true;
        btnRunTremorScan.textContent = "Scanning...";
        btnRunTremorScan.disabled = true;

        showToast("Tremor Scan Active", "Analyzing 9-axis IMU raw telemetry packets...");

        // Simulate 4 seconds Fourier analysis scanning
        setTimeout(() => {
            state.tremor.scanning = false;
            btnRunTremorScan.textContent = "Run Diagnostics Scan";
            btnRunTremorScan.disabled = false;

            // Generate assessment based on whether test buttons or normal state is active
            if (state.tremor.severity === 'Severe') {
                state.tremor.hz = 8.5;
                state.tremor.status = 'ABNORMAL';
                state.tremor.type = 'Action Spasm';
                showCaregiverAlert("Severe neurological spastic tremor detected (8.5 Hz). Doctor alerted.");
            } else {
                // Return mild/normal rating
                const isMild = Math.random() > 0.5;
                state.tremor.hz = isMild ? (3.5 + Math.random() * 2).toFixed(1) : 0.0;
                state.tremor.severity = isMild ? 'Mild' : 'None';
                state.tremor.status = isMild ? 'MONITOR' : 'NORMAL';
                state.tremor.type = isMild ? 'Resting Tremor' : 'N/A';
            }

            // Render output
            tremorStatusText.textContent = state.tremor.status;
            tremorStatusText.className = state.tremor.status === 'NORMAL' ? 'text-emerald' : 'text-pink';
            tremorHzText.textContent = `${state.tremor.hz} Hz`;
            tremorSeverityText.textContent = state.tremor.severity;
            tremorTypeText.textContent = state.tremor.type;

            showNotification("Scan Complete", `AI Classifier compiled. Diagnosis: ${state.tremor.status} - ${state.tremor.severity} (${state.tremor.hz} Hz).`);
        }, 4000);
    });


    // ----------------------------------------------------------------------
    // 7. 🔔 EXERCISE & MEDICATION REMINDERS
    // ----------------------------------------------------------------------
    function renderRemindersList() {
        reminderListContainer.innerHTML = '';
        state.reminders.forEach(rem => {
            const row = document.createElement('div');
            row.className = `reminder-item ${rem.active ? 'alert-active' : ''}`;
            row.innerHTML = `
                <div class="rem-meta">
                    <span class="rem-title">${rem.name}</span>
                    <span class="rem-time font-mono">⏰ ${rem.time}</span>
                </div>
                <button class="reminder-delete-btn" data-id="${rem.id}">&times;</button>
            `;
            reminderListContainer.appendChild(row);
        });

        // Update badge count
        reminderCountBadge.textContent = state.reminders.length;

        // Delete hook
        document.querySelectorAll('.reminder-delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = parseInt(btn.getAttribute('data-id'));
                state.reminders = state.reminders.filter(x => x.id !== id);
                renderRemindersList();
                showToast("Reminder Removed", "Alert cleared from list.");
            });
        });
    }

    reminderBellBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        reminderDropdownPanel.classList.toggle('hidden');
    });

    // Dismiss dropdown if clicking outside
    document.addEventListener('click', () => {
        reminderDropdownPanel.classList.add('hidden');
    });
    reminderDropdownPanel.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    btnAddReminder.addEventListener('click', () => {
        const name = remNameInput.value.trim();
        const time = remTimeInput.value;

        if (!name) {
            showToast("Setup Error", "Enter reminder details description.");
            return;
        }

        state.reminders.push({
            id: Date.now(),
            name: name,
            time: time,
            active: false
        });

        remNameInput.value = '';
        renderRemindersList();
        showToast("Reminder Set", `Alert added for ${time}.`);
    });

    // Check reminders clock every 30 seconds
    setInterval(() => {
        const now = new Date();
        const hrs = now.getHours().toString().padStart(2, '0');
        const mins = now.getMinutes().toString().padStart(2, '0');
        const clockTime = `${hrs}:${mins}`;

        state.reminders.forEach(rem => {
            if (rem.time === clockTime && !rem.active) {
                rem.active = true;
                renderRemindersList();
                showCaregiverAlert(`REMINDER ALERT: Time for your scheduled [${rem.name}].`);
            }
        });
    }, 30000);


    // ----------------------------------------------------------------------
    // 8. ⚠️ CAREGIVER EMERGENCY ALERTS
    // ----------------------------------------------------------------------
    function showCaregiverAlert(msg) {
        caregiverAlertMsg.textContent = msg;
        caregiverAlertBanner.classList.remove('hidden');
        
        // Vibrate browser device if supported
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    }

    dismissAlertBtn.addEventListener('click', () => {
        caregiverAlertBanner.classList.add('hidden');
    });

    // Testing Triggers
    btnPulseAlert.addEventListener('click', () => {
        state.heartRate = 142;
        hrVal.textContent = state.heartRate;
        showCaregiverAlert("WARNING: Heart Rate Spiked to 142 BPM! Caregivers notified via Bluetooth.");
    });

    btnTremorAlert.addEventListener('click', () => {
        state.tremor.severity = 'Severe';
        state.tremor.hz = 8.5;
        state.tremor.status = 'CRITICAL';
        state.tremor.type = 'Neurological Spasm';
        
        tremorStatusText.textContent = state.tremor.status;
        tremorStatusText.className = 'text-pink';
        tremorHzText.textContent = `${state.tremor.hz} Hz`;
        tremorSeverityText.textContent = state.tremor.severity;
        tremorTypeText.textContent = state.tremor.type;

        showCaregiverAlert("CRITICAL TRIGGER: Severe spastic tremors identified (8.5 Hz). Guardian alerted.");
    });


    // ----------------------------------------------------------------------
    // 9. 👨‍⚕️ DOCTOR/THERAPIST PORTAL
    // ----------------------------------------------------------------------
    function loadClinicalPatientData(patientId) {
        patientDirectoryCards.forEach(c => c.classList.remove('active'));
        const activeCard = document.querySelector(`.patient-roster-card[data-patient-id="${patientId}"]`);
        if (activeCard) activeCard.classList.add('active');

        if (patientId === 'p1') {
            clinicalPatientName.textContent = 'Therapy User';
            clinicalRomVal.textContent = '87%';
            clinicalGripVal.textContent = `${state.gripStrength} N`;
            clinicalTremorVal.textContent = `${state.tremor.hz} Hz (${state.tremor.severity})`;
        } else if (patientId === 'p2') {
            clinicalPatientName.textContent = 'Sarah Connor';
            clinicalRomVal.textContent = '52%';
            clinicalGripVal.textContent = '14.2 N';
            clinicalTremorVal.textContent = '4.2 Hz (Mild)';
        } else if (patientId === 'p3') {
            clinicalPatientName.textContent = 'John Doe';
            clinicalRomVal.textContent = '34%';
            clinicalGripVal.textContent = '9.8 N';
            clinicalTremorVal.textContent = '7.8 Hz (Severe)';
        }
    }

    patientDirectoryCards.forEach(card => {
        card.addEventListener('click', () => {
            const pid = card.getAttribute('data-patient-id');
            loadClinicalPatientData(pid);
        });
    });

    btnSavePrescription.addEventListener('click', () => {
        const selectedWorkout = prescribeWorkoutSelect.value;
        const msg = prescribeDoctorMessage.value.trim();

        const routines = {
            'finger-op': 'Finger Opposition Therapy',
            'grip-strength': 'Grip Strength Calibration',
            'supination': 'Wrist Supination/Pronation'
        };

        state.prescriptions.routine = selectedWorkout;
        state.prescriptions.routineName = routines[selectedWorkout];
        state.prescriptions.notes = msg;

        // Sync to Patient Plan dashboard Recommendation card
        aiPlanRecommendation.innerHTML = `<strong>Workout: ${state.prescriptions.routineName}</strong><br>${msg}`;

        showToast("Prescription Updated", "Routine prescription pushed to client terminal successfully.");
    });


    // ----------------------------------------------------------------------
    // 10. 🤖 AI VIRTUAL ASSISTANT (NEUROBOT CHAT DRAWER)
    // ----------------------------------------------------------------------
    neurobotToggleBtn.addEventListener('click', () => {
        neurobotChatDrawer.classList.toggle('hidden');
    });

    const botAnswers = {
        tremor: "A 5Hz resting tremor is commonly associated with basal ganglia pathways and Parkinsonian patterns. If it transitions to an Action Tremor above 6Hz during flex exercises, it indicates spasticity that should be addressed with slow supination routines.",
        recovery: "Looking at your trends, your Range of Motion (ROM) has increased from 72% to 87% over 6 weeks! Grip force is rising steadily at 24.5N. We recommend maintaining your Finger Opposition schedule.",
        spasticity: "To reduce hand spasticity: 1) Perform passive finger extension stretches before starting workouts. 2) Keep the glove haptics enabled for pressure feedback. 3) Reduce speed during digit pinching.",
        default: "That is a great clinical question. I recommend speaking to Dr. Sullivan, or clicking 'Generate Health Report' in the Profile tab to view a detailed performance assessment summary."
    };

    function sendChatMessage(text) {
        if (!text) return;

        // Print User Message
        const userDiv = document.createElement('div');
        userDiv.className = 'msg user-msg';
        userDiv.textContent = text;
        neurobotChatMessages.appendChild(userDiv);
        neurobotChatMessages.scrollTop = neurobotChatMessages.scrollHeight;

        // Auto Bot Typing answer
        setTimeout(() => {
            let reply = botAnswers.default;
            const lower = text.toLowerCase();

            if (lower.includes('tremor') || lower.includes('hz')) reply = botAnswers.tremor;
            else if (lower.includes('track') || lower.includes('progress') || lower.includes('trend')) reply = botAnswers.recovery;
            else if (lower.includes('spasticity') || lower.includes('flex')) reply = botAnswers.spasticity;

            const botDiv = document.createElement('div');
            botDiv.className = 'msg bot-msg';
            botDiv.textContent = reply;
            neurobotChatMessages.appendChild(botDiv);
            neurobotChatMessages.scrollTop = neurobotChatMessages.scrollHeight;
        }, 80000 / 100); // 800ms response
    }

    chatSendBtn.addEventListener('click', () => {
        const text = chatInput.value.trim();
        if (text) {
            sendChatMessage(text);
            chatInput.value = '';
        }
    });

    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            chatSendBtn.click();
        }
    });

    chatPromptBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const qType = btn.getAttribute('data-q');
            sendChatMessage(btn.textContent);
        });
    });


    // ----------------------------------------------------------------------
    // 11. 🎮 GAMIFIED THERAPY GAME (NEURAL PONG CANVAS GAME)
    // ----------------------------------------------------------------------
    btnStartGame.addEventListener('click', () => {
        gameStartScreen.classList.add('hidden');
        startNeuralPongGame();
    });

    function startNeuralPongGame() {
        if (state.game.running) return;

        state.game.running = true;
        state.game.score = 0;
        state.game.level = 1;
        state.game.ball.x = 150;
        state.game.ball.y = 75;
        state.game.ball.dx = 2;
        state.game.ball.dy = 1.5;

        gameScoreBadge.textContent = "SCORE: 0";
        gameLevelText.textContent = "1";

        function gameLoop() {
            if (!state.game.running || state.currentMode !== 'app' || state.activeTab !== 'workouts') {
                state.game.running = false;
                gameStartScreen.classList.remove('hidden');
                return;
            }

            updateGamePhysics();
            drawGameScreen();
            requestAnimationFrame(gameLoop);
        }
        gameLoop();
    }

    function updateGamePhysics() {
        const ball = state.game.ball;
        const paddle = state.game.paddle;

        // Move Ball
        ball.x += ball.dx;
        ball.y += ball.dy;

        // Move paddle using Index Slider flex sensor value (0-100 mapped to 0-115px canvas range)
        const currentFlex = state.flexSensors.index;
        // Map 0-100 flex to paddle Y coordinates (height of canvas is 150, paddle h is 35, range is 0 to 115)
        paddle.y = (currentFlex / 100) * (canvasPong.height - paddle.h);

        // Ceiling and Floor collision
        if (ball.y - ball.r <= 0 || ball.y + ball.r >= canvasPong.height) {
            ball.dy = -ball.dy;
        }

        // Right Wall collision (Auto bounces off right side)
        if (ball.x + ball.r >= canvasPong.width) {
            ball.dx = -ball.dx;
        }

        // Left Paddle collision check
        if (ball.x - ball.r <= paddle.w) {
            if (ball.y >= paddle.y && ball.y <= paddle.y + paddle.h) {
                // Ball blocked by paddle!
                ball.dx = -ball.dx;
                // Add points
                state.game.score++;
                gameScoreBadge.textContent = `SCORE: ${state.game.score}`;

                // Level up speed modifier
                if (state.game.score % 5 === 0) {
                    state.game.level++;
                    gameLevelText.textContent = state.game.level;
                    ball.dx *= 1.25;
                    ball.dy *= 1.25;
                    showToast("Level Up!", `Game level ${state.game.level} reached. Ball speed increased.`);
                }
            } else {
                // Ball passed paddle - GAME OVER!
                state.game.running = false;
                
                // Set highscore
                if (state.game.score > state.game.highscore) {
                    state.game.highscore = state.game.score;
                    localStorage.setItem('neurolink_highscore', state.game.highscore);
                    gameHighscoreText.textContent = state.game.highscore;
                }

                showNotification(
                    "Game Over", 
                    `Neural Pong complete. You reached Level ${state.game.level} with a score of ${state.game.score}.`
                );
                gameStartScreen.classList.remove('hidden');
            }
        }
    }

    function drawGameScreen() {
        // Clear
        ctxPong.fillStyle = '#07090d';
        ctxPong.fillRect(0, 0, canvasPong.width, canvasPong.height);

        // Draw Center Net dash line
        ctxPong.strokeStyle = 'rgba(255,255,255,0.06)';
        ctxPong.lineWidth = 2;
        ctxPong.setLineDash([4, 4]);
        ctxPong.beginPath();
        ctxPong.moveTo(canvasPong.width / 2, 0);
        ctxPong.lineTo(canvasPong.width / 2, canvasPong.height);
        ctxPong.stroke();
        ctxPong.setLineDash([]);

        // Draw Left Paddle (Cyan)
        ctxPong.fillStyle = 'var(--cyan)';
        ctxPong.fillRect(0, state.game.paddle.y, state.game.paddle.w, state.game.paddle.h);

        // Draw Ball (Pink)
        ctxPong.fillStyle = 'var(--pink)';
        ctxPong.beginPath();
        ctxPong.arc(state.game.ball.x, state.game.ball.y, state.game.ball.r, 0, Math.PI * 2);
        ctxPong.fill();
    }


    // ----------------------------------------------------------------------
    // 12. 📋 AUTOMATED HEALTH ASSESSMENT REPORT MODALS & PRINT DIRECTIVE
    // ----------------------------------------------------------------------
    btnGenerateReport.addEventListener('click', () => {
        // Set values inside report overlay sheet
        repTremorVal.textContent = `${state.tremor.hz} Hz (${state.tremor.severity})`;
        repPrescriptionName.textContent = state.prescriptions.routineName;
        repPrescriptionNotes.textContent = state.prescriptions.notes;

        reportModal.classList.remove('hidden');
    });

    reportCloseBtn.addEventListener('click', () => {
        reportModal.classList.add('hidden');
    });

    reportPrintBtn.addEventListener('click', () => {
        window.print(); // Triggers CSS @media print layout
    });


    // ----------------------------------------------------------------------
    // 13. HEART RATE ECG HEART RHYTHM PLOTTER
    // ----------------------------------------------------------------------
    let canvasHr = document.getElementById('canvas-hr-pulse');
    let ctxHr = canvasHr.getContext('2d');
    let xOffset = 0;
    const ecgPoints = [20, 20, 20, 20, 10, 30, -5, 20, 20, 20]; // standard cardiac QRS wave points

    function startECGVisualizer() {
        function drawHRWave() {
            if (state.currentMode !== 'app' || state.activeTab !== 'dash') {
                requestAnimationFrame(drawHRWave);
                return;
            }

            ctxHr.fillStyle = '#0f141c';
            ctxHr.fillRect(0, 0, canvasHr.width, canvasHr.height);
            ctxHr.strokeStyle = 'hsl(150, 90%, 50%)'; // Emerald Green
            ctxHr.lineWidth = 1.5;
            ctxHr.beginPath();

            const speed = 1.5;
            xOffset = (xOffset + speed) % canvasHr.width;

            for (let x = 0; x < canvasHr.width; x++) {
                const cycle = (x - xOffset + canvasHr.width) % 120;
                let y = 18; // baseline

                if (cycle < ecgPoints.length * 4) {
                    const idx = Math.floor(cycle / 4);
                    y = ecgPoints[idx];
                }

                if (x === 0) ctxHr.moveTo(x, y);
                else ctxHr.lineTo(x, y);
            }
            ctxHr.stroke();
            requestAnimationFrame(drawHRWave);
        }
        drawHRWave();
    }

    // Telemetry noise updates
    setInterval(() => {
        if (state.currentMode !== 'app') return;

        if (state.deviceConnected) {
            // Fluctuates around baseline if no alert is triggered
            if (state.heartRate < 100) {
                state.heartRate = 70 + Math.floor(Math.random() * 8);
                hrVal.textContent = state.heartRate;
            }

            state.temperature = (36.4 + Math.random() * 0.4).toFixed(1);
            tempVal.textContent = state.temperature;

            state.accel.x = (0.35 + Math.random() * 0.1).toFixed(2);
            state.accel.y = (0.10 + Math.random() * 0.08).toFixed(2);
            state.accel.z = (0.08 + Math.random() * 0.08).toFixed(2);
            state.gyro.x = (-22 + Math.random() * 4).toFixed(1);
            state.gyro.y = (20 + Math.random() * 5).toFixed(1);
            state.gyro.z = (24 + Math.random() * 4).toFixed(1);

            accelX.textContent = state.accel.x;
            accelY.textContent = state.accel.y;
            accelZ.textContent = state.accel.z;
            gyroX.textContent = state.gyro.x;
            gyroY.textContent = state.gyro.y;
            gyroZ.textContent = state.gyro.z;

            const mainConf = 90 + Math.floor(Math.random() * 9);
            detectedGestureConfidence.style.width = `${mainConf}%`;
            valGestureConfidencePct.textContent = `${mainConf}%`;
        }
    }, 1000);


    // ----------------------------------------------------------------------
    // 14. INTERACTIVE SLIDERS MOVEMENT MONITORING
    // ----------------------------------------------------------------------
    function updateGripStrength() {
        const fingersAvg = (state.flexSensors.index + state.flexSensors.middle + state.flexSensors.ring + state.flexSensors.pinky) / 4;
        state.gripStrength = (fingersAvg * 0.52).toFixed(1);
        valGripStrength.textContent = `${state.gripStrength} N`;
        barGripStrength.style.width = `${Math.min(fingersAvg, 100)}%`;

        if (state.flexSensors.index > 70 && state.flexSensors.middle > 70 && state.flexSensors.ring > 70 && state.flexSensors.pinky > 70) {
            detectedGestureText.textContent = "FIST CLENCH";
        } else if (state.flexSensors.thumb > 70 && state.flexSensors.index < 20 && state.flexSensors.middle < 20) {
            detectedGestureText.textContent = "THUMBS UP";
        } else if (state.flexSensors.index > 75 && state.flexSensors.thumb > 60 && state.flexSensors.middle < 20) {
            detectedGestureText.textContent = "PINCH GESTURE";
        } else if (state.flexSensors.index < 15 && state.flexSensors.middle < 15 && state.flexSensors.ring < 15 && state.flexSensors.pinky < 15) {
            detectedGestureText.textContent = "OPEN PALM";
        } else {
            detectedGestureText.textContent = "CUSTOM SHAPE";
        }

        updateDigitFlexRender(); // bend SVG hand wireframe elements

        if (state.activeSession.active) checkTherapyMatch();
    }

    Object.keys(sliders).forEach(key => {
        const slider = sliders[key];
        slider.addEventListener('input', (e) => {
            const val = parseInt(e.target.value);
            state.flexSensors[key] = val;
            sliderVals[key].textContent = `${val}%`;
            sliderTracks[key].style.width = `${val}%`;
            updateGripStrength();
        });
    });


    // ----------------------------------------------------------------------
    // 15. REHABILITATION PROGRESS LOOP
    // ----------------------------------------------------------------------
    const therapyPrograms = {
        'finger-op': { name: 'Finger Opposition Therapy', duration: 180, targetFinger: 'index', targetValue: 75, targetName: 'INDEX PINCH (75% FLEX)' },
        'grip-strength': { name: 'Grip Strength Calibration', duration: 240, targetFinger: 'middle', targetValue: 90, targetName: 'FULL HAND GRIP FORCE (90% FLEX)' },
        'supination': { name: 'Wrist RotationSupination', duration: 120, targetFinger: 'thumb', targetValue: 60, targetName: 'THUMB ANGLE (60% FLEX)' }
    };

    startTherapyBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const progId = btn.getAttribute('data-prog-id');
            startTherapySession(progId);
        });
    });

    function startTherapySession(progId) {
        const prog = therapyPrograms[progId];
        if (!prog) return;

        state.activeSession.active = true;
        state.activeSession.progId = progId;
        state.activeSession.timer = prog.duration;
        state.activeSession.targetFinger = prog.targetFinger;
        state.activeSession.targetValue = prog.targetValue;
        state.activeSession.targetName = prog.targetName;

        sessionIdleWidget.classList.add('hidden');
        sessionActiveWidget.classList.remove('hidden');

        activeSessionTitle.textContent = prog.name;
        sessionTargetText.textContent = prog.targetName;
        updateTimerDisplay();

        state.activeSession.interval = setInterval(() => {
            state.activeSession.timer--;
            updateTimerDisplay();
            if (state.activeSession.timer <= 0) {
                completeTherapySession(true);
            }
        }, 1000);

        checkTherapyMatch();
        showToast("Therapy Session Started", `Please adjust index or thumb sliders to target calibration value.`);
    }

    function updateTimerDisplay() {
        const mins = Math.floor(state.activeSession.timer / 60);
        const secs = state.activeSession.timer % 60;
        sessionTimerText.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    function checkTherapyMatch() {
        const currentVal = state.flexSensors[state.activeSession.targetFinger];
        const targetVal = state.activeSession.targetValue;
        const deviation = Math.abs(currentVal - targetVal);
        const accuracy = Math.max(0, 100 - deviation);
        state.activeSession.matchAccuracy = accuracy;

        const offset = 314.16 - (accuracy / 100) * 314.16;
        accuracyCircleProgress.style.strokeDashoffset = offset;
        accuracyCirclePct.textContent = `${accuracy}%`;
        sessionAccuracyVal.textContent = `${accuracy}%`;

        if (accuracy >= 95) {
            sessionAccuracyVal.className = "font-mono text-emerald";
            accuracyCircleProgress.style.stroke = "var(--emerald)";
            setTimeout(() => {
                if (state.activeSession.active && state.activeSession.matchAccuracy >= 95) {
                    completeTherapySession(true);
                }
            }, 1500);
        } else {
            sessionAccuracyVal.className = "font-mono text-cyan";
            accuracyCircleProgress.style.stroke = "var(--cyan)";
        }
    }

    function completeTherapySession(success = true) {
        clearInterval(state.activeSession.interval);
        state.activeSession.active = false;
        
        sessionActiveWidget.classList.add('hidden');
        sessionIdleWidget.classList.remove('hidden');

        if (success) {
            showNotification(
                "Therapy Routine Complete!",
                "Great progress! Digital flexion sensor accuracy registered at 96% matching efficiency. Performance sync to portal completed."
            );
        }
    }

    function cancelActiveTherapy() {
        completeTherapySession(false);
        showToast("Therapy Cancelled", "Active physical session was stopped.");
    }
    cancelSessionBtn.addEventListener('click', cancelActiveTherapy);


    // ----------------------------------------------------------------------
    // 16. SMART GESTURES LAB
    // ----------------------------------------------------------------------
    function renderGesturesList() {
        gesturesListContainer.innerHTML = '';
        state.gestures.forEach(g => {
            const item = document.createElement('div');
            item.className = 'gesture-list-item';
            item.innerHTML = `
                <div class="g-meta">
                    <div class="g-name">
                        <span class="dot-indicator ${g.active ? 'green-dot' : 'red-dot'}"></span>
                        ${g.name}
                    </div>
                    <div class="g-action">Action: <span class="font-mono">${g.action}</span></div>
                    <div class="g-accuracy font-mono">Classifier Accuracy: ${g.accuracy}%</div>
                </div>
                <button class="btn btn-secondary btn-sm toggle-gesture-btn" data-id="${g.id}">
                    ${g.active ? 'Disable' : 'Enable'}
                </button>
            `;
            gesturesListContainer.appendChild(item);
        });

        document.querySelectorAll('.toggle-gesture-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-id');
                const g = state.gestures.find(x => x.id === id);
                if (g) {
                    g.active = !g.active;
                    renderGesturesList();
                    showToast(g.active ? "Gesture Enabled" : "Gesture Disabled", `Mapped trigger "${g.name}" updated.`);
                }
            });
        });
    }

    btnOpenCalibration.addEventListener('click', () => {
        calibrationIdle.classList.add('hidden');
        calibrationRunning.classList.remove('hidden');
        state.calibration.step = 1;
        updateCalibrationUI();
    });

    function updateCalibrationUI() {
        calStep1.className = `step-badge ${state.calibration.step === 1 ? 'active' : ''}`;
        calStep2.className = `step-badge ${state.calibration.step === 2 ? 'active' : ''}`;
        calStep3.className = `step-badge ${state.calibration.step === 3 ? 'active' : ''}`;

        calFormSection.classList.add('hidden');
        calHoldSection.classList.add('hidden');
        calSuccessSection.classList.add('hidden');

        if (state.calibration.step === 1) calFormSection.classList.remove('hidden');
        else if (state.calibration.step === 2) {
            calHoldSection.classList.remove('hidden');
            startHoldCalibration();
        } else if (state.calibration.step === 3) calSuccessSection.classList.remove('hidden');
    }

    startRecordingBtn.addEventListener('click', () => {
        const name = newGestureNameInput.value.trim();
        if (!name) {
            showToast("Setup Error", "Please provide a gesture designation name.");
            return;
        }
        state.calibration.step = 2;
        updateCalibrationUI();
    });

    function startHoldCalibration() {
        state.calibration.countdown = 3;
        calCountdownText.textContent = state.calibration.countdown;
        calProgressFill.style.width = '0%';
        calFlexSummary.textContent = `T${state.flexSensors.thumb}, I${state.flexSensors.index}, M${state.flexSensors.middle}, R${state.flexSensors.ring}, P${state.flexSensors.pinky}`;

        const interval = setInterval(() => {
            state.calibration.countdown--;
            calCountdownText.textContent = state.calibration.countdown;
            const pct = ((3 - state.calibration.countdown) / 3) * 100;
            calProgressFill.style.width = `${pct}%`;

            if (state.calibration.countdown <= 0) {
                clearInterval(interval);
                state.calibration.tempFlex = { ...state.flexSensors };
                state.calibration.step = 3;
                updateCalibrationUI();
            }
        }, 1000);
    }

    completeCalibrationBtn.addEventListener('click', () => {
        const name = newGestureNameInput.value.trim();
        const action = newGestureActionSelect.value;
        const newId = 'g_' + Date.now();

        state.gestures.push({
            id: newId, name: name, action: action, accuracy: 92 + Math.floor(Math.random() * 7), active: true, count: 0
        });

        newGestureNameInput.value = '';
        state.calibration.step = 1;
        calibrationRunning.classList.add('hidden');
        calibrationIdle.classList.remove('hidden');

        renderGesturesList();
        showToast("Gesture Compiled!", `Successfully configured "${name}" for action "${action}".`);
    });


    // ----------------------------------------------------------------------
    // 17. DEVICE PAIRING
    // ----------------------------------------------------------------------
    function renderPairedDevices() {
        pairedDevicesContainer.innerHTML = '';
        state.devices.forEach(dev => {
            const item = document.createElement('div');
            item.className = `device-card-item ${dev.connected ? 'connected' : 'disconnected'}`;
            item.innerHTML = `
                <div class="dev-meta">
                    <div class="dev-title-row">
                        <span class="status-dot ${dev.connected ? 'green-dot' : 'red-dot'}"></span>
                        <h4>${dev.name}</h4>
                        <span class="badge ${dev.id === 'glove' ? 'badge-cyan' : 'badge-green'} font-mono">${dev.type}</span>
                    </div>
                    <p class="font-mono text-muted subtitle font-11">Addr: ${dev.address} | Battery: ${dev.connected ? dev.battery + '%' : 'N/A'}</p>
                </div>
                <button class="btn btn-secondary btn-sm toggle-conn-btn" data-id="${dev.id}">
                    ${dev.connected ? 'Disconnect' : 'Connect'}
                </button>
            `;
            pairedDevicesContainer.appendChild(item);
        });

        document.querySelectorAll('.toggle-conn-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-id');
                const dev = state.devices.find(x => x.id === id);
                if (dev) {
                    dev.connected = !dev.connected;
                    renderPairedDevices();
                    updateGlobalDeviceStatus();
                    showToast(dev.connected ? "Device Connected" : "Device Disconnected", `State for ${dev.name} updated.`);
                }
            });
        });
    }

    function updateGlobalDeviceStatus() {
        const glove = state.devices.find(x => x.id === 'glove');
        if (glove && glove.connected) {
            hudDeviceBadge.innerHTML = `<span class="status-dot blink green-dot"></span><span class="label font-mono">GLOVE: CONNECTED</span>`;
            hudDeviceBadge.style.borderColor = "rgba(0, 255, 128, 0.15)";
            hudDeviceBadge.style.background = "rgba(0, 255, 128, 0.08)";
            menuDeviceDot.className = "dot-indicator green-dot";
            state.deviceConnected = true;
        } else {
            hudDeviceBadge.innerHTML = `<span class="status-dot red-dot"></span><span class="label font-mono text-pink">GLOVE: OFFLINE</span>`;
            hudDeviceBadge.style.borderColor = "rgba(255, 0, 150, 0.15)";
            hudDeviceBadge.style.background = "rgba(255, 0, 150, 0.08)";
            menuDeviceDot.className = "dot-indicator red-dot";
            state.deviceConnected = false;
        }
    }

    btnScanDevices.addEventListener('click', () => {
        scanEmptyState.classList.add('hidden');
        scanLoadingIndicator.classList.remove('hidden');
        scannedDevicesList.innerHTML = '';

        setTimeout(() => {
            scanLoadingIndicator.classList.add('hidden');
            const discovered = [
                { id: 'dev_ext_1', name: 'NeuroGlove Pro X', type: 'Glove Sensor', address: '00:1A:7D:DA:71:11' },
                { id: 'dev_ext_2', name: 'NeuroBand v2', type: 'Bio-Telemetry', address: '00:1A:7D:DA:71:22' },
                { id: 'dev_ext_3', name: 'Standard TV BLE', type: 'Peripheral', address: 'B4:12:F3:D2:09:A5' }
            ];

            discovered.forEach(d => {
                const isPaired = state.devices.some(x => x.address === d.address);
                if (isPaired) return;

                const row = document.createElement('div');
                row.className = 'device-card-item';
                row.innerHTML = `
                    <div class="dev-meta">
                        <div class="dev-title-row">
                            <span class="status-dot red-dot"></span>
                            <h4>${d.name}</h4>
                            <span class="badge badge-beta font-mono">${d.type}</span>
                        </div>
                        <p class="font-mono text-muted subtitle font-11">Address: ${d.address}</p>
                    </div>
                    <button class="btn btn-primary btn-sm pair-device-btn" data-addr="${d.address}">Pair Device</button>
                `;
                scannedDevicesList.appendChild(row);
            });

            if (scannedDevicesList.children.length === 0) {
                scannedDevicesList.innerHTML = '<p class="font-mono text-center text-muted">All nearby Neurolink components already paired.</p>';
            }

            document.querySelectorAll('.pair-device-btn').forEach(pairBtn => {
                pairBtn.addEventListener('click', () => {
                    const addr = pairBtn.getAttribute('data-addr');
                    const targetDiscovered = discovered.find(x => x.address === addr);
                    if (targetDiscovered) {
                        state.devices.push({
                            id: targetDiscovered.id, name: targetDiscovered.name, type: targetDiscovered.type, address: targetDiscovered.address, battery: 100, connected: true
                        });
                        renderPairedDevices();
                        updateGlobalDeviceStatus();
                        scannedDevicesList.innerHTML = '';
                        scanEmptyState.classList.remove('hidden');
                        showNotification("Pairing Successful", `Device ${targetDiscovered.name} paired.`);
                    }
                });
            });
        }, 2500);
    });

    headerSyncBtn.addEventListener('click', () => {
        headerSyncBtn.classList.add('blink');
        showToast("Synchronizing BLE Cache", "Updating medical cloud log history...");
        setTimeout(() => {
            headerSyncBtn.classList.remove('blink');
            showToast("Sync Complete", "Dynamic sensor graphs are now up to date.");
        }, 1200);
    });


    // ----------------------------------------------------------------------
    // 18. TELEMETRY EXPORT
    // ----------------------------------------------------------------------
    function showToast(title, message) {
        const toast = document.createElement('div');
        toast.className = 'glass-panel';
        toast.style.position = 'fixed';
        toast.style.bottom = '24px';
        toast.style.right = '24px';
        toast.style.zIndex = '9999';
        toast.style.maxWidth = '320px';
        toast.style.padding = '16px';
        toast.style.borderLeft = '3px solid var(--violet)';
        toast.style.boxShadow = '0 10px 30px rgba(0,0,0,0.5)';
        toast.style.animation = 'fadeInModal 0.2s ease-out';
        
        toast.innerHTML = `
            <h5 class="font-mono" style="color: var(--violet); margin-bottom: 4px; text-transform: uppercase; font-size:11px;">${title}</h5>
            <p style="font-size:12px; line-height: 1.4; color: var(--text-primary);">${message}</p>
        `;
        document.body.appendChild(toast);
        setTimeout(() => {
            toast.style.animation = 'fadeInModal 0.2s ease-in reverse';
            setTimeout(() => toast.remove(), 200);
        }, 3000);
    }

    function showNotification(title, bodyText) {
        modalTitle.textContent = title;
        modalBody.textContent = bodyText;
        globalModal.classList.remove('hidden');
    }
    modalCloseBtn.addEventListener('click', () => globalModal.classList.add('hidden'));

    btnExportData.addEventListener('click', () => {
        const clientReport = {
            patientId: "NL-48092",
            generatedAt: new Date().toISOString(),
            clinicianContact: therapistEmailInput.value,
            telemetrySummary: { dailySteps: 8234, caloriesKcal: 342, streakDays: 24, completedSessionsCount: 42 },
            sensorCalibrationMatrix: { flexThresholds: state.flexSensors, gripStrengthN: parseFloat(state.gripStrength) },
            hapticEnabled: settingHaptic.checked,
            sharingAuthorized: settingTelemetry.checked
        };

        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(clientReport, null, 4));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", `NEUROLINK_ClinicalReport_NL-48092.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();

        showToast("Clinical Data Compiled", "JSON Performance file downloaded.");
    });


    // ----------------------------------------------------------------------
    // 19. 🎬 INTERACTIVE 20s DEMO VIDEO PLAYER (TIMELINE ENGINE & WEB AUDIO SYNTH)
    // ----------------------------------------------------------------------
    const playDemoBtn = document.getElementById('play-demo-video-btn');
    const videoDemoModal = document.getElementById('video-demo-modal');
    const btnVideoPlayPause = document.getElementById('btn-video-play-pause');
    const btnCloseVideo = document.getElementById('btn-close-video');
    const videoTimer = document.getElementById('video-timer');
    const videoProgressFill = document.getElementById('video-progress-fill');
    const videoCaptionText = document.getElementById('video-caption-text');

    // Mock UI Elements inside video screen
    const mockHr = document.getElementById('mock-hr');
    const mockTremor = document.getElementById('mock-tremor');
    const mockDeviceBadge = document.getElementById('mock-device-badge');

    // Mock SVG digits
    const mDigits = {
        thumb: document.getElementById('m-digit-thumb'),
        index: document.getElementById('m-digit-index'),
        middle: document.getElementById('m-digit-middle'),
        ring: document.getElementById('m-digit-ring'),
        pinky: document.getElementById('m-digit-pinky')
    };

    let videoState = {
        playing: false,
        tick: 0, // 0 to 200 (100ms ticks = 20 seconds total)
        interval: null,
        audioCtx: null,
        humNode: null
    };

    // Synthesizer Audio Generator using Web Audio API
    function initVideoAudio() {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            videoState.audioCtx = new AudioContextClass();
            
            // 1. Futuristic background ambient hum
            const osc = videoState.audioCtx.createOscillator();
            const gain = videoState.audioCtx.createGain();
            
            osc.type = 'sawtooth';
            osc.frequency.value = 55; // Low A note hum
            gain.gain.value = 0.012; // Very quiet background layer
            
            // Lowpass filter to make it warm
            const filter = videoState.audioCtx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 150;
            
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(videoState.audioCtx.destination);
            
            osc.start();
            videoState.humNode = osc;
        } catch (e) {
            console.warn("Web Audio API not supported on browser:", e);
        }
    }

    function playSynthBeep(freq, duration, type = 'sine', volume = 0.05) {
        if (!videoState.audioCtx) return;
        try {
            const osc = videoState.audioCtx.createOscillator();
            const gain = videoState.audioCtx.createGain();
            
            osc.type = type;
            osc.frequency.value = freq;
            gain.gain.value = volume;
            
            osc.connect(gain);
            gain.connect(videoState.audioCtx.destination);
            
            osc.start();
            
            // Smooth release decay
            gain.gain.exponentialRampToValueAtTime(0.001, videoState.audioCtx.currentTime + duration);
            osc.stop(videoState.audioCtx.currentTime + duration);
        } catch (e) {}
    }

    function stopVideoAudio() {
        if (videoState.humNode) {
            try { videoState.humNode.stop(); } catch(e){}
            videoState.humNode = null;
        }
        if (videoState.audioCtx) {
            try { videoState.audioCtx.close(); } catch(e){}
            videoState.audioCtx = null;
        }
    }

    // Modal click triggers
    playDemoBtn.addEventListener('click', () => {
        videoDemoModal.classList.remove('hidden');
        startVideoPlayback();
    });

    btnCloseVideo.addEventListener('click', () => {
        stopVideoPlayback();
        videoDemoModal.classList.add('hidden');
    });

    btnVideoPlayPause.addEventListener('click', () => {
        if (videoState.playing) {
            pauseVideoPlayback();
        } else {
            resumeVideoPlayback();
        }
    });

    function startVideoPlayback() {
        videoState.playing = true;
        videoState.tick = 0;
        btnVideoPlayPause.textContent = "Pause";
        
        initVideoAudio();
        playSynthBeep(523.25, 0.4, 'triangle'); // C5 Start Beep
        
        runVideoTimelineLoop();
    }

    function pauseVideoPlayback() {
        videoState.playing = false;
        btnVideoPlayPause.textContent = "Play";
        clearInterval(videoState.interval);
        
        if (videoState.audioCtx) {
            try { videoState.audioCtx.suspend(); } catch(e){}
        }
    }

    function resumeVideoPlayback() {
        videoState.playing = true;
        btnVideoPlayPause.textContent = "Pause";
        
        if (videoState.audioCtx) {
            try { videoState.audioCtx.resume(); } catch(e){}
        } else {
            initVideoAudio();
        }
        
        runVideoTimelineLoop();
    }

    function stopVideoPlayback() {
        videoState.playing = false;
        clearInterval(videoState.interval);
        stopVideoAudio();
    }

    function runVideoTimelineLoop() {
        clearInterval(videoState.interval);
        
        videoState.interval = setInterval(() => {
            if (!videoState.playing) return;

            videoState.tick++;
            updateVideoUI();

            if (videoState.tick >= 200) {
                // Video finished
                stopVideoPlayback();
                videoTimer.textContent = "0:20 / 0:20";
                videoProgressFill.style.width = "100%";
                videoCaptionText.textContent = "Cinematic Demo Complete. Click 'Exit Player' to explore the live app portal!";
                btnVideoPlayPause.textContent = "Replay";
            }
        }, 100);
    }

    function updateVideoUI() {
        const tick = videoState.tick;
        
        // 1. Time display
        const seconds = Math.floor(tick / 10);
        const millis = (tick % 10) * 100;
        videoTimer.textContent = `0:${seconds.toString().padStart(2, '0')} / 0:20`;
        
        // 2. Progress fill
        const pct = (tick / 200) * 100;
        videoProgressFill.style.width = `${pct}%`;

        // 3. Simulated Heart Rate pulse fluctuations
        if (tick % 12 === 0) {
            const hr = 70 + Math.floor(Math.random() * 8);
            mockHr.textContent = `${hr} BPM`;
            
            // play sync pulse beep
            if (tick < 160) {
                playSynthBeep(659.25, 0.08, 'sine', 0.02); // E5 minor pulse
            }
        }

        // 4. Cinematic Chapter Actions (20 Seconds Timeline)
        
        // --- CHAPTER 1: Real-time Glove Bending (0s - 4s) ---
        if (tick >= 0 && tick < 40) {
            videoCaptionText.textContent = "📊 REAL-TIME MOVEMENT MONITORING: Capturing flex readings. Bending Index Finger Digit 2...";
            
            // Curl index finger from 0 to 80 degrees
            const flexIndex = Math.min((tick / 40) * 80, 80);
            if (mDigits.index) mDigits.index.style.transform = `rotate(-${flexIndex}deg)`;
            
            // Minor curl middle
            const flexMid = Math.min((tick / 40) * 30, 30);
            if (mDigits.middle) mDigits.middle.style.transform = `rotate(-${flexMid}deg)`;
        }
        
        // --- CHAPTER 2: AI Tremor Diagnostic Scan (4s - 8s) ---
        else if (tick >= 40 && tick < 80) {
            videoCaptionText.textContent = "🧠 AI TREMOR SCANNER: Analyzing 9-axis gyroscope accelerometer packets for parkinsonian spasticity...";
            
            mockTremor.textContent = "SCANNING...";
            mockTremor.className = "val text-pink";

            // Sound effect sweep during scan
            if (tick % 3 === 0) {
                const sweepFreq = 300 + (tick - 40) * 6;
                playSynthBeep(sweepFreq, 0.05, 'triangle', 0.03);
            }
        }
        
        // --- CHAPTER 3: AI Tremor Classification Lock (8s - 12s) ---
        else if (tick >= 80 && tick < 120) {
            mockTremor.textContent = "TREMOR: 5.8 Hz (MILD)";
            mockTremor.className = "val text-pink";
            
            videoCaptionText.textContent = "🧠 AI ASSESSMENT COMPLETE: Classification locks on Mild Resting Tremor at 5.8Hz frequency.";
            
            // Sound play once on lock
            if (tick === 80) {
                playSynthBeep(880, 0.3, 'square', 0.04); // A5 chord ring
            }
            
            // Jitter the glove hand SVG slightly to represent the tremor frequency!
            const jitter = Math.sin(tick * 0.8) * 3;
            const mockHandSvg = document.getElementById('mock-hand-svg');
            if (mockHandSvg) {
                mockHandSvg.style.transform = `translate(${jitter}px, 0)`;
            }
        }
        
        // --- CHAPTER 4: Doctor / Therapist portal Prescriptions (12s - 16s) ---
        else if (tick >= 120 && tick < 160) {
            // Reset hand jitter
            const mockHandSvg = document.getElementById('mock-hand-svg');
            if (mockHandSvg) mockHandSvg.style.transform = 'translate(0, 0)';

            mockDeviceBadge.textContent = "CLINICIAN VIEW";
            mockDeviceBadge.className = "mock-badge badge-violet";
            
            videoCaptionText.textContent = "👨‍⚕️ DOCTOR PORTAL: Clinicians review range of motion analytics remotely and adjust exercise prescriptions.";
            
            if (tick === 120) {
                playSynthBeep(440, 0.2, 'sine');
            }
        }
        
        // --- CHAPTER 5: Caregiver Alerts & printable PDF health sheet (16s - 20s) ---
        else if (tick >= 160 && tick < 200) {
            mockDeviceBadge.textContent = "GLOVE: ALERT!";
            mockDeviceBadge.className = "mock-badge badge-live animate-pulse";
            
            videoCaptionText.textContent = "⚠️ EMERGENCY ALERTS: Caregiver links flash warnings if critical telemetry drops are registered.";
            
            // Flashing screen color
            const screen = document.getElementById('video-screen');
            if (tick % 4 === 0) {
                screen.style.background = 'rgba(255, 0, 85, 0.08)';
                playSynthBeep(120, 0.1, 'sawtooth', 0.05); // low buzz alert
            } else {
                screen.style.background = '#030508';
            }
        }
    }
});

