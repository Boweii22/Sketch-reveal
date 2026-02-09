(function () {
  'use strict';

  function show(el) { if (el) el.removeAttribute('hidden'); }
  function hide(el) { if (el) el.setAttribute('hidden', ''); }

  const uploadZone = document.getElementById('uploadZone');
  const fileInput = document.getElementById('fileInput');
  const controls = document.getElementById('controls');
  const stage = document.getElementById('stage');
  const stageInner = document.getElementById('stageInner');
  const loading = document.getElementById('loading');
  const styleSelect = document.getElementById('styleSelect');
  const speedSelect = document.getElementById('speedSelect');
  const drawBtn = document.getElementById('drawBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const uploadDifferentBtn = document.getElementById('uploadDifferentBtn');

  if (!fileInput || !uploadZone) return;

  let lastImageData = null;
  let lastFile = null;

  var PRESET_NAMES = {
    default: 'default',
    posterized1: 'posterized1',
    posterized2: 'posterized2',
    bw: 'grayscale'
  };

  function hasImageTracer() {
    return typeof window.ImageTracer !== 'undefined' && window.ImageTracer && typeof window.ImageTracer.imagedataToSVG === 'function';
  }

  function getImageDataFromFile(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const canvas = document.createElement('canvas');
        const maxDim = 900;
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h / w) * maxDim);
            w = maxDim;
          } else {
            w = Math.round((w / h) * maxDim);
            h = maxDim;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        resolve({ imageData, width: w, height: h });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load image'));
      };
      img.src = url;
    });
  }

  function traceToSVG(imageData, presetKey) {
    if (!hasImageTracer()) throw new Error('ImageTracer not loaded');
    if (!imageData || !imageData.data || !imageData.width || !imageData.height) {
      throw new Error('Invalid image data');
    }
    var T = window.ImageTracer;
    var presetName = PRESET_NAMES[presetKey] || 'default';
    var svgString;
    try {
      svgString = T.imagedataToSVG(imageData, presetName);
    } catch (e) {
      var opts = { viewbox: true, scale: 1, numberofcolors: 16 };
      svgString = T.imagedataToSVG(imageData, opts);
    }
    if (!svgString || typeof svgString !== 'string' || svgString.indexOf('<svg') === -1) {
      throw new Error('Tracer returned no SVG');
    }
    return svgString;
  }

  function injectAndAnimate(svgString, speed) {
    stageInner.innerHTML = '';
    var progressWrap = document.getElementById('drawingProgress');
    var progressFill = document.getElementById('drawingProgressFill');
    var progressStatus = document.getElementById('drawingProgressStatus');
    if (progressWrap) progressWrap.classList.remove('drawing-progress--complete');
    if (progressFill) progressFill.style.width = '0%';
    if (progressStatus) progressStatus.textContent = 'Drawing…';

    var wrap = document.createElement('div');
    wrap.innerHTML = svgString.trim();
    var svg = wrap.querySelector('svg');
    if (!svg) return;

    var viewBox = svg.getAttribute('viewBox') || (svg.getAttribute('width') && svg.getAttribute('height')
      ? '0 0 ' + svg.getAttribute('width') + ' ' + svg.getAttribute('height') : null);
    if (viewBox) {
      var parts = viewBox.split(/\s+/);
      if (parts.length === 4) {
        var vbW = parseFloat(parts[2]);
        var vbH = parseFloat(parts[3]);
        if (vbW > 0 && vbH > 0) {
          svg.setAttribute('viewBox', viewBox);
          svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
          var paper = stageInner.closest('.stage__paper');
          if (paper) paper.style.aspectRatio = vbW + ' / ' + vbH;
        }
      }
    }

    svg.querySelectorAll('path').forEach(function (p) {
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', '#000');
      p.setAttribute('stroke-width', '1');
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
    });

    stageInner.appendChild(svg);

    var pathData = [];
    svg.querySelectorAll('path').forEach(function (p) {
      var len = p.getTotalLength();
      if (len > 0 && isFinite(len)) {
        p.style.strokeDasharray = len;
        p.style.strokeDashoffset = len;
        p.style.transition = 'none';
        pathData.push({ path: p, len: len });
      }
    });

    var totalPaths = pathData.length;
    var baseDuration = speed < 0.5 ? 12000 / speed : 2800 / speed;
    var stagger = speed < 0.5 ? 60 : 35;

    function runAnimation() {
      var start = performance.now();
      function tick(now) {
        var elapsed = now - start;
        var totalProgress = 0;
        pathData.forEach(function (item, index) {
          var path = item.path;
          var len = item.len;
          var delay = index * stagger;
          var duration = Math.max(500, baseDuration * 0.6 / Math.max(1, pathData.length * 0.3));
          var progress = elapsed < delay ? 0 : Math.min(1, (elapsed - delay) / duration);
          var eased = 1 - Math.pow(1 - progress, 1.4);
          path.style.strokeDashoffset = len * (1 - eased);
          totalProgress += eased;
        });
        var percent = totalPaths ? Math.min(100, Math.round((totalProgress / totalPaths) * 100)) : 0;
        if (progressFill) progressFill.style.width = percent + '%';
        if (progressStatus) progressStatus.textContent = 'Drawing… ' + percent + '% (' + Math.min(totalPaths, Math.floor(totalProgress)) + ' of ' + totalPaths + ' strokes)';

        var maxDelay = (pathData.length - 1) * stagger;
        var maxDuration = Math.max(500, baseDuration * 0.6 / Math.max(1, pathData.length * 0.3));
        var allDone = elapsed >= maxDelay + maxDuration;
        if (allDone) {
          if (progressFill) progressFill.style.width = '100%';
          if (progressStatus) progressStatus.textContent = 'Complete';
          if (progressWrap) progressWrap.classList.add('drawing-progress--complete');
        } else {
          requestAnimationFrame(tick);
        }
      }
      requestAnimationFrame(tick);
    }

    requestAnimationFrame(runAnimation);
  }

  function showImageFallback(imageData, width, height) {
    stageInner.innerHTML = '';
    var canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    var ctx = canvas.getContext('2d');
    ctx.putImageData(imageData, 0, 0);
    var img = document.createElement('img');
    img.src = canvas.toDataURL('image/png');
    img.alt = 'Uploaded image';
    img.style.maxWidth = '100%';
    img.style.height = 'auto';
    img.style.opacity = '0';
    stageInner.appendChild(img);
    img.onload = function () {
      img.style.transition = 'opacity 0.6s ease';
      img.style.opacity = '1';
    };
  }

  function setLoadingText(text) {
    const loadingText = document.querySelector('.loading__text');
    if (loadingText) loadingText.textContent = text;
  }

  function runTraceAndDraw(file, presetKey, speed) {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      return;
    }
    if (!hasImageTracer()) {
      alert('Tracing library did not load. Please open this page via a local server (e.g. run "npx serve ." in this folder and open the URL in your browser).');
      return;
    }

    hide(uploadZone);
    hide(stage);
    setLoadingText('Loading image…');
    show(loading);

    getImageDataFromFile(file)
      .then(function (result) {
        var imageData = result.imageData;
        var width = result.width;
        var height = result.height;
        setLoadingText('Tracing image…');
        lastImageData = result;
        lastFile = file;
        try {
          var svgString = traceToSVG(imageData, presetKey);
          hide(loading);
          show(controls);
          show(stage);
          injectAndAnimate(svgString, parseFloat(speed));
        } catch (err) {
          console.error(err);
          hide(loading);
          show(controls);
          show(stage);
          showImageFallback(imageData, width, height);
          alert('Tracing failed (library may not load over file://). Your image is shown. For drawing animation, open this page via a local server: run "npx serve ." in this folder.');
        }
      })
      .catch((err) => {
        hide(loading);
        show(uploadZone);
        alert('Could not load image. Try another file.');
        console.error(err);
      });
  }

  function onFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const preset = styleSelect.value;
    const speed = speedSelect.value;
    runTraceAndDraw(file, preset, speed);
  }

  uploadZone.addEventListener('click', (e) => {
    if (e.target === fileInput) return;
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return;
    onFile(file);
    fileInput.value = '';
  });

  uploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadZone.classList.add('drag-over');
  });
  uploadZone.addEventListener('dragleave', () => {
    uploadZone.classList.remove('drag-over');
  });
  uploadZone.addEventListener('drop', function (e) {
    e.preventDefault();
    uploadZone.classList.remove('drag-over');
    var file = e.dataTransfer.files[0];
    if (!file) return;
    onFile(file);
  });

  drawBtn.addEventListener('click', function () {
    if (!lastImageData || !lastFile) return;
    var preset = styleSelect.value;
    var speed = speedSelect.value;
    runTraceAndDraw(lastFile, preset, speed);
  });

  function downloadDrawing() {
    var svg = stageInner.querySelector('svg');
    var imgEl = stageInner.querySelector('img');
    var scale = 2;
    var filename = 'sketch-reveal-' + Date.now() + '.png';

    function doDownload(dataUrl) {
      var a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      a.click();
    }

    if (svg) {
      var vb = svg.getAttribute('viewBox');
      var w = svg.clientWidth || 800;
      var h = svg.clientHeight || 600;
      if (vb) {
        var parts = vb.split(/\s+/);
        if (parts.length === 4) {
          w = parseFloat(parts[2]);
          h = parseFloat(parts[3]);
        }
      }
      w = Math.round(w * scale);
      h = Math.round(h * scale);
      var svgClone = svg.cloneNode(true);
      svgClone.setAttribute('width', w);
      svgClone.setAttribute('height', h);
      var s = new XMLSerializer();
      var str = s.serializeToString(svgClone);
      var blob = new Blob([str], { type: 'image/svg+xml;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        var dataUrl = canvas.toDataURL('image/png');
        doDownload(dataUrl);
        URL.revokeObjectURL(url);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
      };
      img.src = url;
    } else if (imgEl && imgEl.src) {
      var im = new Image();
      im.onload = function () {
        var c = document.createElement('canvas');
        c.width = im.naturalWidth * scale;
        c.height = im.naturalHeight * scale;
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(im, 0, 0, c.width, c.height);
        doDownload(c.toDataURL('image/png'));
      };
      im.src = imgEl.src;
    }
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', function () {
      if (!stageInner.querySelector('svg') && !stageInner.querySelector('img')) return;
      downloadDrawing();
    });
  }

  if (uploadDifferentBtn) {
    uploadDifferentBtn.addEventListener('click', function () {
      hide(stage);
      hide(controls);
      show(uploadZone);
      fileInput.value = '';
      fileInput.click();
    });
  }

  styleSelect.addEventListener('change', () => {
    if (!lastFile) return;
    const preset = styleSelect.value;
    const speed = speedSelect.value;
    runTraceAndDraw(lastFile, preset, speed);
  });
  speedSelect.addEventListener('change', () => {
    if (!lastFile) return;
    const preset = styleSelect.value;
    const speed = speedSelect.value;
    runTraceAndDraw(lastFile, preset, speed);
  });
})();
