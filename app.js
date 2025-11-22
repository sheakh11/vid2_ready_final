// Global Variables
let ffmpeg = null;
let videoFile = null;
let isFFmpegLoaded = false;
let selectionRegion = null;
let isDrawing = false;
let startX, startY;
let startTime = null;

// DOM Elements
const uploadArea = document.getElementById('uploadArea');
const uploadBtn = document.getElementById('uploadBtn');
const videoInput = document.getElementById('videoInput');
const uploadSection = document.getElementById('uploadSection');
const editorSection = document.getElementById('editorSection');
const videoPreview = document.getElementById('videoPreview');
const selectionCanvas = document.getElementById('selectionCanvas');
const selectionBox = document.getElementById('selectionBox');
const playPauseBtn = document.getElementById('playPauseBtn');
const timeline = document.getElementById('timeline');
const timeDisplay = document.getElementById('timeDisplay');
const modeBtns = document.querySelectorAll('.mode-btn');
const clearSelectionBtn = document.getElementById('clearSelection');
const removalMethodSelect = document.getElementById('removalMethod');
const colorPickerGroup = document.getElementById('colorPickerGroup');
const coverColorInput = document.getElementById('coverColor');
const colorSwatches = document.querySelectorAll('.color-swatch');
const qualitySelect = document.getElementById('qualitySelect');
const processBtn = document.getElementById('processBtn');
const progressContainer = document.getElementById('progressContainer');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const downloadBtn = document.getElementById('downloadBtn');
const loadingOverlay = document.getElementById('loadingOverlay');
const manualInstructions = document.getElementById('manualInstructions');

// Initialize App
async function initApp() {
    setupEventListeners();
    await loadFFmpeg();
}

// Load FFmpeg
async function loadFFmpeg() {
    try {
        loadingOverlay.classList.remove('hidden');

        const { createFFmpeg, fetchFile } = FFmpeg;
        ffmpeg = createFFmpeg({
            log: true,
            progress: ({ ratio }) => {
                if (ratio > 0 && ratio <= 1) {
                    const percentage = Math.round(ratio * 100);
                    updateProgressWithTime(percentage, ratio);
                }
            },
            corePath: 'https://unpkg.com/@ffmpeg/core@0.11.0/dist/ffmpeg-core.js'
        });

        await ffmpeg.load();
        window.fetchFile = fetchFile;

        isFFmpegLoaded = true;
        loadingOverlay.classList.add('hidden');
        console.log('FFmpeg loaded successfully');
    } catch (error) {
        console.error('Failed to load FFmpeg:', error);
        loadingOverlay.classList.add('hidden');
        alert('فشل في تحميل مكتبات المعالجة. يرجى تحديث الصفحة والمحاولة مرة أخرى.');
    }
}

// Setup Event Listeners
function setupEventListeners() {
    uploadBtn.addEventListener('click', () => videoInput.click());
    videoInput.addEventListener('change', handleFileSelect);

    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('drag-over');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('drag-over');
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('drag-over');
        const files = e.dataTransfer.files;
        if (files.length > 0 && files[0].type.startsWith('video/')) {
            handleFile(files[0]);
        }
    });

    playPauseBtn.addEventListener('click', togglePlayPause);
    videoPreview.addEventListener('timeupdate', updateTimeline);
    timeline.addEventListener('input', seekVideo);

    selectionCanvas.addEventListener('mousedown', startDrawing);
    selectionCanvas.addEventListener('mousemove', draw);
    selectionCanvas.addEventListener('mouseup', stopDrawing);
    selectionCanvas.addEventListener('mouseleave', stopDrawing);

    modeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            modeBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const mode = btn.dataset.mode;
            handleModeChange(mode);
        });
    });

    clearSelectionBtn.addEventListener('click', clearSelection);

    removalMethodSelect.addEventListener('change', (e) => {
        if (e.target.value === 'cover') {
            colorPickerGroup.classList.remove('hidden');
        } else {
            colorPickerGroup.classList.add('hidden');
        }
    });

    colorSwatches.forEach(swatch => {
        swatch.addEventListener('click', () => {
            const color = swatch.dataset.color;
            coverColorInput.value = color;
        });
    });

    processBtn.addEventListener('click', processVideo);
    downloadBtn.addEventListener('click', downloadProcessedVideo);
}

// Handle File Select
function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) handleFile(file);
}

// Handle File
function handleFile(file) {
    if (!file.type.startsWith('video/')) {
        alert('يرجى اختيار ملف فيديو صحيح');
        return;
    }

    if (file.size > 500 * 1024 * 1024) {
        alert('حجم الملف كبير جداً. الحد الأقصى 500 ميجابايت');
        return;
    }

    videoFile = file;
    loadVideo(file);
}

// Load Video
function loadVideo(file) {
    const url = URL.createObjectURL(file);
    videoPreview.src = url;

    videoPreview.addEventListener('loadedmetadata', () => {
        console.log('🎬 Video metadata loaded');
        uploadSection.classList.add('hidden');
        editorSection.classList.remove('hidden');
        setupCanvas();
        processBtn.disabled = false;
        console.log('🔓 Process button enabled');
        showEstimatedTime();
    });
}

// Show Estimated Processing Time
function showEstimatedTime() {
    const duration = videoPreview.duration;
    const width = videoPreview.videoWidth;
    const quality = qualitySelect.value;

    let speedFactor = 0.2; // default slow
    if (quality === 'low') speedFactor = 0.4; // faster
    if (quality === 'medium') speedFactor = 0.3;

    const estimatedMinutes = Math.ceil(duration / speedFactor / 60);

    if (estimatedMinutes > 3) {
        const message = `⚠️ تنبيه: الفيديو قد يستغرق ~${estimatedMinutes} دقيقة للمعالجة.\nللحصول على نتائج أسرع، اختر "جودة منخفضة".`;
        setTimeout(() => alert(message), 500);
    }
}

// Setup Canvas
function setupCanvas() {
    const video = videoPreview;
    selectionCanvas.width = video.videoWidth;
    selectionCanvas.height = video.videoHeight;
}

// Video Controls
function togglePlayPause() {
    if (videoPreview.paused) {
        videoPreview.play();
        playPauseBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
    } else {
        videoPreview.pause();
        playPauseBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
    }
}

function updateTimeline() {
    const video = videoPreview;
    const percentage = (video.currentTime / video.duration) * 100;
    timeline.value = percentage;

    const currentTime = formatTime(video.currentTime);
    const duration = formatTime(video.duration);
    timeDisplay.textContent = `${currentTime} / ${duration}`;
}

function seekVideo() {
    const video = videoPreview;
    const time = (timeline.value / 100) * video.duration;
    video.currentTime = time;
}

function formatTime(seconds) {
    if (isNaN(seconds)) return '00:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// Selection Drawing
function startDrawing(e) {
    const rect = selectionCanvas.getBoundingClientRect();
    const scaleX = selectionCanvas.width / rect.width;
    const scaleY = selectionCanvas.height / rect.height;

    startX = (e.clientX - rect.left) * scaleX;
    startY = (e.clientY - rect.top) * scaleY;
    isDrawing = true;
}

function draw(e) {
    if (!isDrawing) return;

    const rect = selectionCanvas.getBoundingClientRect();
    const scaleX = selectionCanvas.width / rect.width;
    const scaleY = selectionCanvas.height / rect.height;

    const currentX = (e.clientX - rect.left) * scaleX;
    const currentY = (e.clientY - rect.top) * scaleY;

    const width = currentX - startX;
    const height = currentY - startY;

    updateSelectionBox(startX, startY, width, height);
}

function stopDrawing(e) {
    if (!isDrawing) return;

    const rect = selectionCanvas.getBoundingClientRect();
    const scaleX = selectionCanvas.width / rect.width;
    const scaleY = selectionCanvas.height / rect.height;

    const currentX = (e.clientX - rect.left) * scaleX;
    const currentY = (e.clientY - rect.top) * scaleY;

    const width = Math.abs(currentX - startX);
    const height = Math.abs(currentY - startY);
    const x = Math.min(startX, currentX);
    const y = Math.min(startY, currentY);

    if (width > 10 && height > 10) {
        selectionRegion = { x, y, width, height };
        updateSelectionBox(x, y, width, height);
        processBtn.disabled = false;
    }

    isDrawing = false;
}

function updateSelectionBox(x, y, width, height) {
    const rect = selectionCanvas.getBoundingClientRect();
    const scaleX = rect.width / selectionCanvas.width;
    const scaleY = rect.height / selectionCanvas.height;

    const displayX = Math.min(x, x + width) * scaleX;
    const displayY = Math.min(y, y + height) * scaleY;
    const displayWidth = Math.abs(width) * scaleX;
    const displayHeight = Math.abs(height) * scaleY;

    selectionBox.style.left = `${displayX}px`;
    selectionBox.style.top = `${displayY}px`;
    selectionBox.style.width = `${displayWidth}px`;
    selectionBox.style.height = `${displayHeight}px`;
    selectionBox.classList.remove('hidden');
}


function clearSelection() {
    selectionRegion = null;
    selectionBox.classList.add('hidden');
    processBtn.disabled = true;
}

// Handle Mode Change
function handleModeChange(mode) {
    if (mode === 'manual') {
        manualInstructions.style.display = 'block';
        selectionCanvas.style.pointerEvents = 'auto';
    } else {
        manualInstructions.style.display = 'none';
        selectionCanvas.style.pointerEvents = 'none';
        if (mode === 'auto' || mode === 'smart') {
            processBtn.disabled = false;
        }
    }
}

// Process Video
async function processVideo() {
    if (!isFFmpegLoaded) {
        alert('المكتبات لم يتم تحميلها بعد. يرجى الانتظار قليلاً.');
        return;
    }

    const activeMode = document.querySelector('.mode-btn.active').dataset.mode;
    const removalMethod = removalMethodSelect.value;
    const quality = qualitySelect.value;

    if (activeMode === 'manual' && !selectionRegion) {
        alert('يرجى تحديد منطقة العلامة المائية أولاً');
        return;
    }

    startTime = null;
    processBtn.disabled = true;
    progressContainer.classList.remove('hidden');
    downloadBtn.classList.add('hidden');

    try {
        updateProgress(0, 'جاري تحضير الفيديو...');

        const inputFileName = 'input.mp4';
        const outputFileName = 'output.mp4';

        ffmpeg.FS('writeFile', inputFileName, await window.fetchFile(videoFile));

        updateProgress(5, 'جاري معالجة الفيديو...');

        const command = buildFFmpegCommand(inputFileName, outputFileName, {
            mode: activeMode,
            method: removalMethod,
            region: selectionRegion,
            quality: quality,
            color: coverColorInput.value,
            videoWidth: videoPreview.videoWidth,
            videoHeight: videoPreview.videoHeight
        });

        console.log('FFmpeg command:', command.join(' '));

        await ffmpeg.run(...command);

        updateProgress(95, 'جاري تحضير الملف للتحميل...');

        const data = ffmpeg.FS('readFile', outputFileName);
        const blob = new Blob([data.buffer], { type: 'video/mp4' });
        const url = URL.createObjectURL(blob);

        downloadBtn.dataset.url = url;
        downloadBtn.dataset.filename = `watermark_removed_${Date.now()}.mp4`;

        updateProgress(100, 'اكتملت المعالجة بنجاح!');
        downloadBtn.classList.remove('hidden');
        const downloadSection = document.getElementById('downloadSection');
        if (downloadSection) downloadSection.classList.remove('hidden');

    } catch (error) {
        console.error('Processing error:', error);
        alert('حدث خطأ أثناء معالجة الفيديو: ' + error.message);
        progressContainer.classList.add('hidden');
    } finally {
        processBtn.disabled = false;
    }
}

// Build FFmpeg Command (OPTIMIZED)
function buildFFmpegCommand(input, output, options) {
    const { mode, method, region, quality, color, videoWidth, videoHeight } = options;

    let command = ['-i', input];
    let filters = [];

    // ✅ OPTIMIZATION 1: Auto-scale large videos
    const shouldScale = videoWidth > 1280 || videoHeight > 720;
    if (shouldScale && quality === 'low') {
        filters.push('scale=1280:-1');
    }

    // Quality settings - OPTIMIZED PRESETS
    const qualitySettings = {
        high: ['-c:v', 'libx264', '-preset', 'medium', '-crf', '18'],
        medium: ['-c:v', 'libx264', '-preset', 'fast', '-crf', '23'],
        low: ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-tune', 'fastdecode']  // ⚡ 3-4x faster
    };

    // Add watermark removal filter
    if (mode === 'manual' && region) {
        const { x, y, width, height } = region;
        const roundedX = Math.round(x);
        const roundedY = Math.round(y);
        const roundedW = Math.round(width);
        const roundedH = Math.round(height);

        if (method === 'delogo') {
            filters.push(`delogo=x=${roundedX}:y=${roundedY}:w=${roundedW}:h=${roundedH}`);
        } else if (method === 'blur') {
            filters.push(`crop=${roundedW}:${roundedH}:${roundedX}:${roundedY},boxblur=10:1[blurred];[0:v][blurred]overlay=${roundedX}:${roundedY}`);
        } else if (method === 'pixelate') {
            command.push('-filter_complex',
                `[0:v]crop=${roundedW}:${roundedH}:${roundedX}:${roundedY},scale=iw/10:ih/10,scale=${roundedW}:${roundedH}:flags=neighbor[pixelated];[0:v][pixelated]overlay=${roundedX}:${roundedY}`
            );
        } else if (method === 'cover') {
            const hexColor = color.replace('#', '0x');
            filters.push(`drawbox=x=${roundedX}:y=${roundedY}:w=${roundedW}:h=${roundedH}:color=${hexColor}:t=fill`);
        }
    } else if (mode === 'auto' || mode === 'smart') {
        filters.push('delogo=x=10:y=10:w=100:h=50');
    }

    // Add combined filters
    if (filters.length > 0 && method !== 'pixelate') {
        command.push('-vf', filters.join(','));
    }

    // ✅ OPTIMIZATION 2: Faster encoding settings
    command.push(...qualitySettings[quality]);

    // ✅ OPTIMIZATION 3: Copy audio (no re-encoding)
    command.push('-c:a', 'copy');

    // ✅ OPTIMIZATION 4: Faster seeking
    command.push('-movflags', '+faststart');

    command.push(output);

    return command;
}

// Update Progress
function updateProgress(percentage, message) {
    progressFill.style.width = `${percentage}%`;
    progressText.textContent = message;
}

// Update Progress with Time Estimate
function updateProgressWithTime(percentage, ratio) {
    if (!startTime) startTime = Date.now();

    const elapsed = (Date.now() - startTime) / 1000;
    const speed = ratio / elapsed;
    const remaining = (1 - ratio) / speed;

    const mins = Math.floor(remaining / 60);
    const secs = Math.floor(remaining % 60);

    let message = `جاري المعالجة... ${percentage}%`;
    if (remaining > 0 && remaining < 3600 && percentage > 5) {
        message += ` - متبقي: ${mins}د ${secs}ث`;
    }

    progressFill.style.width = `${percentage}%`;
    progressText.textContent = message;
}

// Download Processed Video
function downloadProcessedVideo() {
    const url = downloadBtn.dataset.url;
    const filename = downloadBtn.dataset.filename;

    if (!url || !filename) {
        alert('لا يوجد فيديو جاهز للتحميل');
        return;
    }

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
        document.body.removeChild(a);
    }, 200);

    setTimeout(() => {
        alert(`✅ تم بدء التحميل!\n\n📁 تحقق من مجلد التنزيلات\n📝 ${filename}`);
    }, 300);
}

// Initialize App
initApp();
