const DEMO_VIDEO = '/recording-demo.mp4';
const DEMO_INFO = '/recording-demo.json';
const MAX_BYTES = 12 * 1024 * 1024;
const MAX_SECONDS = 90;
const RECORD_LABEL = 'Show us how you work';
const MEDIA = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

function supportedRecorderType() {
  return ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/mp4', 'video/webm']
    .find(type => MediaRecorder.isTypeSupported(type));
}

function clock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

export function mountRecording(root, { onAnalysis = () => {} } = {}) {
  if (!root) throw new Error('Recording panel is missing.');
  root.innerHTML = `
    <div class="uw-rec-player">
      <video controls playsinline preload="metadata" poster="/recording-demo.jpg" aria-label="Invoice exception screen recording"></video>
    </div>
    <div class="uw-rec-meta">
      <span data-rec-label>INV-100 · Microsoft Excel</span><span data-rec-time></span>
      <a href="/INV-100.xlsx" download data-example-workbook aria-label="Download the synthetic historical Excel workbook">Download workbook
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>
      </a>
    </div>
    <div class="uw-rec-controls">
      <button type="button" data-rec-record aria-describedby="uw-record-hint">
        <svg class="uw-rec-camera" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="14" height="14" rx="2"/><path d="m16 10 4.2-3a1 1 0 0 1 1.6.8v8.4a1 1 0 0 1-1.6.8L16 14z"/></svg>
        <span class="uw-rec-stop" aria-hidden="true"></span><span data-rec-record-label>${RECORD_LABEL}</span>
      </button>
      <button type="button" data-rec-upload>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></svg>
        Upload clip
      </button>
    </div>
    <span class="uw-rec-sr-only" id="uw-record-hint">Record a screen, window or browser tab.</span>
    <input class="uw-rec-hidden" type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" data-rec-input>
    <div class="uw-rec-actions" hidden>
      <button type="button" data-rec-analyze>Analyze with Gemini</button>
      <a data-rec-download download>Save clip</a>
      <button type="button" data-rec-reset>Restore example</button>
    </div>
    <div class="uw-rec-status" role="status" aria-live="polite"></div>`;
  const $ = selector => root.querySelector(selector);
  const video = $('video');
  const input = $('[data-rec-input]');
  const record = $('[data-rec-record]');
  const recordLabel = $('[data-rec-record-label]');
  const upload = $('[data-rec-upload]');
  const status = $('.uw-rec-status');
  const actions = $('.uw-rec-actions');
  const analyze = $('[data-rec-analyze]');
  const save = $('[data-rec-download]');
  const label = $('[data-rec-label]');
  const time = $('[data-rec-time]');
  let source = null, objectURL = '', recorder = null, stream = null, captureTimer = null;
  let analysisAbort = null, version = 0, demoData = null, capturing = false, disposed = false;

  function notice(message, error = false) {
    status.textContent = message;
    status.classList.toggle('uw-rec-error', error);
  }
  function releaseURL() {
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = '';
  }
  function stopTracks() {
    clearInterval(captureTimer);
    captureTimer = null;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    capturing = false;
    record.removeAttribute('data-recording');
    recordLabel.textContent = RECORD_LABEL;
    upload.disabled = false;
    record.disabled = false;
  }
  function stopCapture() {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }
  async function restore() {
    const request = ++version;
    analysisAbort?.abort();
    stopCapture();
    source = null;
    releaseURL();
    $('[data-example-workbook]').hidden = false;
    video.poster = '/recording-demo.jpg';
    video.setAttribute('aria-label', 'Historical invoice exception screen recording');
    video.src = DEMO_VIDEO;
    video.load();
    actions.hidden = true;
    label.textContent = 'INV-100 · Microsoft Excel';
    time.textContent = '';
    notice('');
    if (!demoData) {
      try {
        const response = await fetch(DEMO_INFO);
        if (!response.ok) throw new Error('Example observations could not load.');
        demoData = await response.json();
      } catch (error) {
        if (request === version && !disposed) notice('The sample observations could not load. Restore the example to retry.', true);
        return;
      }
    }
    if (version === request && !disposed) onAnalysis(demoData);
  }
  function receive(file, name, mime = file.type.split(';')[0]) {
    if (!MEDIA.has(mime)) { notice('Choose a WebM, MP4 or MOV recording.', true); return; }
    if (!file.size || file.size > MAX_BYTES) { notice('Choose a clip smaller than 12 MB.', true); return; }
    version++;
    analysisAbort?.abort();
    releaseURL();
    source = {file, mime};
    objectURL = URL.createObjectURL(file);
    $('[data-example-workbook]').hidden = true;
    video.removeAttribute('poster');
    video.setAttribute('aria-label', 'Selected recording: ' + name);
    video.src = objectURL;
    video.load();
    actions.hidden = false;
    analyze.disabled = false;
    save.href = objectURL;
    save.download = name;
    label.textContent = name;
    time.textContent = '';
    onAnalysis(null);
    notice('Ready to analyze. Gemini will receive this clip when you choose Analyze.');
  }
  async function recordScreen() {
    if (capturing) { stopCapture(); return; }
    if (!navigator.mediaDevices?.getDisplayMedia || !window.MediaRecorder) {
      notice('Screen capture is unavailable in this browser. Upload a video to continue.', true);
      return;
    }
    const startVersion = version;
    record.disabled = true;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({video:{frameRate:12, width:{ideal:1280},height:{ideal:720}}, audio:false});
      if (disposed || startVersion !== version) { stopTracks(); return; }
      const type = supportedRecorderType();
      recorder = new MediaRecorder(stream, {...(type ? {mimeType:type} : {}),videoBitsPerSecond:750000});
      const chunks = [];
      let totalBytes = 0;
      let failed = false;
      recorder.ondataavailable = event => {
        if (!event.data.size) return;
        totalBytes += event.data.size;
        chunks.push(event.data);
        if (totalBytes >= MAX_BYTES - 512 * 1024) stopCapture();
      };
      recorder.onerror = () => { failed = true; stopTracks(); notice('Recording failed. Try again or upload a clip.',true); };
      recorder.onstop = () => {
        const mime = recorder.mimeType.split(';')[0];
        stopTracks();
        if (!disposed && version === startVersion && !failed) receive(new Blob(chunks,{type:mime}), 'work-recording.' + (mime === 'video/mp4' ? 'mp4' : 'webm'),mime);
        recorder = null;
      };
      stream.getVideoTracks()[0].addEventListener('ended',stopCapture,{once:true});
      recorder.start(1000);
      capturing = true;
      record.disabled = false;
      record.dataset.recording = 'true';
      upload.disabled = true;
      const start = Date.now();
      const tick = () => {
        const elapsed = (Date.now()-start)/1000;
        recordLabel.textContent = 'Stop recording · ' + clock(elapsed);
        if (elapsed >= MAX_SECONDS) stopCapture();
      };
      tick(); captureTimer = setInterval(tick,400);
      notice('Recording your selected screen. Capture stops after 90 seconds.');
    } catch(error) {
      stopTracks();
      notice(error.name === 'NotAllowedError' ? 'Screen sharing was cancelled or denied.' : 'Could not start capture. Try uploading a clip.', true);
    }
  }
  async function analyzeClip() {
    if (!source || analyze.disabled) return;
    const request = version;
    analysisAbort?.abort();
    analysisAbort = new AbortController();
    analyze.disabled = true;
    notice('Reviewing your recording and drafting timestamped steps…');
    try {
      const response = await fetch('/api/analyze-recording',{method:'POST',headers:{'Content-Type':source.mime},body:source.file,signal:analysisAbort.signal});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'The analysis service did not return observations.');
      if (version !== request || disposed) return;
      onAnalysis(result);
      notice('Your working method now includes steps from this recording.');
    } catch(error) {
      if (version !== request || disposed || error.name === 'AbortError') return;
      notice(error.message || 'The recording could not be analysed. Try again.',true);
    } finally {
      if (version === request && !disposed) analyze.disabled = false;
    }
  }
  const seek = event => {
    const seconds=Number(event.detail?.seconds);
    if (!Number.isFinite(seconds) || !video.currentSrc) return;
    const target = Math.max(0, seconds);
    video.currentTime = Number.isFinite(video.duration) ? Math.min(target, Math.max(0,video.duration-.05)) : target;
    video.play().catch(()=>{});
  };
  record.addEventListener('click',recordScreen);
  upload.addEventListener('click',()=>input.click());
  input.addEventListener('change',()=>{const file=input.files[0]; if(file) receive(file,file.name); input.value='';});
  analyze.addEventListener('click',analyzeClip);
  $('[data-rec-reset]').addEventListener('click',restore);
  video.addEventListener('loadedmetadata',()=>{ if(Number.isFinite(video.duration)) time.textContent=clock(video.duration); });
  video.addEventListener('error',()=>notice('This browser could not play the clip. Try an MP4 or WebM file.',true));
  document.addEventListener('unwork-seek',seek);
  document.addEventListener('unwork-recording-reset',restore);
  restore();
  return {reset:restore,seek:seconds=>seek({detail:{seconds}}),destroy(){
    disposed=true;version++;analysisAbort?.abort();stopCapture();stopTracks();releaseURL();
    document.removeEventListener('unwork-seek',seek);document.removeEventListener('unwork-recording-reset',restore);
  }};
}
