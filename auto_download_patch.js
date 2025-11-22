// الحل البسيط: تحميل تلقائي بعد المعالجة
// سأضيف هذا الكود في نهاية ملف app.js الأصلي

// نسخة محسّنة من processVideo مع تحميل تلقائي
async function processVideoWithAutoDownload() {
    if (!isFFmpegLoaded) {
        alert('المكتبات لم يتم تحميلها بعد. يرجى الانتظار قليلاً.');
        return;
    }

    const activeMode = document.querySelector('.mode-btn.active').dataset.mode;
    const removalMethod = document.getElementById('removalMethod').value;
    const quality = document.getElementById('qualitySelect').value;

    if (activeMode === 'manual' && !selectionRegion) {
        alert('يرجى تحديد منطقة العلامة المائية أولاً');
        return;
    }

    startTime = null;
    const processBtn = document.getElementById('processBtn');
    const progressContainer = document.getElementById('progressContainer');
    const downloadBtn = document.getElementById('downloadBtn');
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');

    processBtn.disabled = true;
    progressContainer.classList.remove('hidden');
    downloadBtn.classList.add('hidden');

    try {
        progressFill.style.width = '0%';
        progressText.textContent = 'جاري تحضير الفيديو...';

        const inputFileName = 'input.mp4';
        const outputFileName = 'output.mp4';

        ffmpeg.FS('writeFile', inputFileName, await window.fetchFile(videoFile));

        progressFill.style.width = '5%';
        progressText.textContent = 'جاري معالجة الفيديو...';

        const videoPreview = document.getElementById('videoPreview');
        const coverColorInput = document.getElementById('coverColor');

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

        progressFill.style.width = '95%';
        progressText.textContent = 'جاري تحضير الملف للتحميل...';

        const data = ffmpeg.FS('readFile', outputFileName);
        const blob = new Blob([data.buffer], { type: 'video/mp4' });
        const filename = `watermark_removed_${Date.now()}.mp4`;

        progressFill.style.width = '100%';
        progressText.textContent = 'اكتملت المعالجة! جاري التحميل...';

        // ✅ التحميل التلقائي بعد ثانية واحدة
        setTimeout(() => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();

            setTimeout(() => {
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                alert('✅ تم التحميل!\n\n📁 تحقق من مجلد Downloads\n📝 ' + filename);
            }, 200);
        }, 1000);

        downloadBtn.classList.remove('hidden');

    } catch (error) {
        console.error('Processing error:', error);
        alert('حدث خطأ أثناء معالجة الفيديو: ' + error.message);
        progressContainer.classList.add('hidden');
    } finally {
        processBtn.disabled = false;
    }
}

// استبدال الدالة القديمة بالجديدة
if (typeof processVideo !== 'undefined') {
    processVideo = processVideoWithAutoDownload;
}
