// Native Chrome encoder for WhatsApp Sound Stickers:
// - Audio -> Ogg/Opus (48 kHz mono, WebCodecs AudioEncoder + Ogg CRC-32 muxer + FX & normalize)
// - Visual -> Static or Animated WebP (zoom, flip, bg removal, white outline, erase mask, meme text, motion)
(() => {
  const MAX_WEBP_BYTES = 950_000;
  const MAX_OGG_BYTES = 950_000;
  const SAMPLE_RATE = 48000;
  const te = new TextEncoder();

  // ------------------------------------------------------------------ CRC-32 (Ogg non-reflected 0x04C11DB7)
  const OGG_CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) {
      r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
    }
    OGG_CRC_TABLE[i] = r >>> 0;
  }

  function oggCrc32(bytes) {
    let crc = 0;
    for (let i = 0; i < bytes.length; i++) {
      crc = ((crc << 8) ^ OGG_CRC_TABLE[((crc >>> 24) ^ bytes[i]) & 0xff]) >>> 0;
    }
    return crc >>> 0;
  }

  function buildOggPage({ headerType = 0, granulePos = 0n, serial = 0x53435331, seq = 0, packets = [] }) {
    const segs = [];
    let bodyLen = 0;
    for (const pkt of packets) {
      bodyLen += pkt.length;
      let rem = pkt.length;
      while (rem >= 255) {
        segs.push(255);
        rem -= 255;
      }
      segs.push(rem);
    }
    const page = new Uint8Array(27 + segs.length + bodyLen);
    const dv = new DataView(page.buffer);
    page.set([0x4f, 0x67, 0x67, 0x53], 0);
    page[4] = 0;
    page[5] = headerType;
    dv.setBigUint64(6, BigInt(granulePos), true);
    dv.setUint32(14, serial >>> 0, true);
    dv.setUint32(18, seq >>> 0, true);
    dv.setUint32(22, 0, true);
    page[26] = segs.length;
    page.set(segs, 27);
    let off = 27 + segs.length;
    for (const pkt of packets) {
      page.set(pkt, off);
      off += pkt.length;
    }
    dv.setUint32(22, oggCrc32(page), true);
    return page;
  }

  function buildOpusHead(channels = 1, preSkip = 312, sampleRate = SAMPLE_RATE) {
    const buf = new Uint8Array(19);
    const dv = new DataView(buf.buffer);
    buf.set(te.encode('OpusHead'), 0);
    buf[8] = 1;
    buf[9] = channels;
    dv.setUint16(10, preSkip, true);
    dv.setUint32(12, sampleRate, true);
    dv.setInt16(16, 0, true);
    buf[18] = 0;
    return buf;
  }

  function buildOpusTags(vendor = 'StickerConAudio') {
    const vBytes = te.encode(vendor);
    const buf = new Uint8Array(8 + 4 + vBytes.length + 4);
    const dv = new DataView(buf.buffer);
    buf.set(te.encode('OpusTags'), 0);
    dv.setUint32(8, vBytes.length, true);
    buf.set(vBytes, 12);
    dv.setUint32(12 + vBytes.length, 0, true);
    return buf;
  }

  function concatArrays(chunks) {
    let total = 0;
    for (const c of chunks) total += c.length;
    const out = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) {
      out.set(c, off);
      off += c.length;
    }
    return out;
  }

  function buildOggOpus(encodedPackets, preSkip = 312) {
    const serial = 0x53435331;
    const pages = [];
    let seq = 0;
    pages.push(buildOggPage({ headerType: 0x02, granulePos: 0n, serial, seq: seq++, packets: [buildOpusHead(1, preSkip, SAMPLE_RATE)] }));
    pages.push(buildOggPage({ headerType: 0x00, granulePos: 0n, serial, seq: seq++, packets: [buildOpusTags()] }));

    let granule = BigInt(preSkip);
    for (let i = 0; i < encodedPackets.length; i++) {
      const item = encodedPackets[i];
      const bytes = item instanceof Uint8Array ? item : item.data;
      const samples = item instanceof Uint8Array ? 960 : (item.granuleSamples || 960);
      granule += BigInt(samples);
      const isLast = i === encodedPackets.length - 1;
      pages.push(
        buildOggPage({
          headerType: isLast ? 0x04 : 0x00,
          granulePos: granule,
          serial,
          seq: seq++,
          packets: [bytes],
        })
      );
    }
    return concatArrays(pages);
  }

  async function sha256Base64(bytes) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const arr = new Uint8Array(digest);
    let s = '';
    for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
    return btoa(s);
  }

  async function renderAudioSegment(decodedBuffer, startSec, endSec, { effect = 'normal', normalize = false } = {}) {
    const s = Math.max(0, Number(startSec) || 0);
    const e = Math.min(decodedBuffer.duration, Math.max(s + 0.2, Number(endSec) || decodedBuffer.duration));
    const rawDur = Math.max(0.2, e - s);
    const rate = effect === 'chipmunk' ? 1.45 : effect === 'deep' ? 0.75 : 1.0;
    const extraTail = effect === 'echo' ? 0.35 : 0;
    const outDur = Math.min(10, Math.max(0.2, rawDur / rate + extraTail));
    const totalSamples = Math.max(960, Math.round(outDur * SAMPLE_RATE));

    const offline = new OfflineAudioContext(1, totalSamples, SAMPLE_RATE);
    const src = offline.createBufferSource();
    src.buffer = decodedBuffer;
    src.playbackRate.value = rate;

    if (effect === 'echo') {
      const dry = offline.createGain();
      const wet = offline.createGain();
      const delay = offline.createDelay(1.0);
      const feedback = offline.createGain();
      dry.gain.value = 0.85;
      wet.gain.value = 0.45;
      delay.delayTime.value = 0.17;
      feedback.gain.value = 0.35;

      src.connect(dry);
      dry.connect(offline.destination);
      src.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(wet);
      wet.connect(offline.destination);
    } else {
      src.connect(offline.destination);
    }

    src.start(0, s, rawDur);
    const rendered = await offline.startRendering();
    const pcm = new Float32Array(rendered.getChannelData(0));

    if (normalize) {
      let peak = 0;
      for (let i = 0; i < pcm.length; i++) {
        const a = Math.abs(pcm[i]);
        if (a > peak) peak = a;
      }
      if (peak > 0.01) {
        const gain = 0.94 / peak;
        for (let i = 0; i < pcm.length; i++) {
          pcm[i] = Math.max(-1, Math.min(1, pcm[i] * gain));
        }
      }
    }

    // 5 ms fade-in / fade-out
    const fadeSamples = Math.min(240, Math.floor(pcm.length / 4));
    for (let i = 0; i < fadeSamples; i++) {
      const g = i / fadeSamples;
      pcm[i] *= g;
      pcm[pcm.length - 1 - i] *= g;
    }

    return { pcm, durationSec: outDur, sampleRate: SAMPLE_RATE };
  }

  async function encodeAudioToOggOpus(blob, startSec = 0, endSec = 5, audioOpts = {}) {
    if (typeof AudioEncoder === 'undefined') {
      throw new Error('Este navegador no soporta WebCodecs AudioEncoder');
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    let decoded;
    try {
      decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    } finally {
      await ctx.close().catch(() => {});
    }

    const { pcm, durationSec } = await renderAudioSegment(decoded, startSec, endSec, audioOpts);
    const bitrate = Math.max(16000, Math.min(32000, Math.floor((0.9 * MAX_OGG_BYTES * 8) / durationSec)));
    const packets = [];

    const encoder = new AudioEncoder({
      output: (chunk) => {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        const samples = Math.max(120, Math.round(((chunk.duration || 20000) * SAMPLE_RATE) / 1_000_000));
        packets.push({ data, granuleSamples: samples });
      },
      error: (err) => {
        throw err;
      },
    });

    encoder.configure({
      codec: 'opus',
      sampleRate: SAMPLE_RATE,
      numberOfChannels: 1,
      bitrate,
    });

    const frameSize = 960;
    let timestampUs = 0;
    for (let off = 0; off < pcm.length; off += frameSize) {
      const slice = new Float32Array(frameSize);
      const len = Math.min(frameSize, pcm.length - off);
      slice.set(pcm.subarray(off, off + len), 0);
      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: SAMPLE_RATE,
        numberOfFrames: frameSize,
        numberOfChannels: 1,
        timestamp: timestampUs,
        data: slice,
      });
      encoder.encode(audioData);
      audioData.close();
      timestampUs += 20_000;
    }

    await encoder.flush();
    encoder.close();

    if (!packets.length) throw new Error('No se pudieron codificar paquetes Opus');
    const oggBytes = buildOggOpus(packets, 312);
    if (oggBytes.length > MAX_OGG_BYTES) {
      throw new Error(`El audio Ogg/Opus pesa ${Math.round(oggBytes.length / 1024)} KB (máx. 950 KB)`);
    }
    const soundSha256 = await sha256Base64(oggBytes);
    const oggBlob = new Blob([oggBytes], { type: 'audio/ogg; codecs=opus' });
    return { oggBlob, oggBytes, soundSha256, durationSec };
  }

  // ------------------------------------------------------------------ WebP / RIFF / EXIF
  function makeChunk(fourcc, data) {
    const pad = data.length & 1;
    const out = new Uint8Array(8 + data.length + pad);
    const dv = new DataView(out.buffer);
    out.set(te.encode(fourcc), 0);
    dv.setUint32(4, data.length, true);
    out.set(data, 8);
    return out;
  }

  function readChunks(webpBytes) {
    if (webpBytes.length < 12) throw new Error('WebP inválido');
    const dv = new DataView(webpBytes.buffer, webpBytes.byteOffset, webpBytes.byteLength);
    const chunks = [];
    let off = 12;
    while (off + 8 <= webpBytes.length) {
      const fourcc = String.fromCharCode(webpBytes[off], webpBytes[off + 1], webpBytes[off + 2], webpBytes[off + 3]);
      const size = dv.getUint32(off + 4, true);
      const start = off + 8;
      const end = Math.min(webpBytes.length, start + size);
      chunks.push({ fourcc, data: webpBytes.subarray(start, end) });
      off = start + size + (size & 1);
    }
    return chunks;
  }

  function wrapRiffWebp(chunks) {
    const body = concatArrays([te.encode('WEBP'), ...chunks]);
    const header = new Uint8Array(8);
    header.set(te.encode('RIFF'), 0);
    new DataView(header.buffer).setUint32(4, body.length, true);
    return concatArrays([header, body]);
  }

  async function buildWhatsAppExif({ packName = '', publisher = '', soundSha256 = '' }) {
    const cleanPack = String(packName || '').trim().slice(0, 128);
    const cleanPub = String(publisher || '').trim().slice(0, 128);
    const packId =
      cleanPack || cleanPub
        ? await (async () => {
            const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(`scs|${cleanPack}|${cleanPub}`)));
            const hex = Array.from(digest.subarray(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
            return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
          })()
        : crypto.randomUUID();

    const meta = {
      'sticker-pack-id': packId,
      emojis: ['🔊'],
    };
    if (cleanPack) meta['sticker-pack-name'] = cleanPack;
    if (cleanPub) meta['sticker-pack-publisher'] = cleanPub;
    if (soundSha256) meta['sound-sha256'] = soundSha256;

    const jsonBytes = te.encode(JSON.stringify(meta));
    const tiff = new Uint8Array(26 + jsonBytes.length);
    const dv = new DataView(tiff.buffer);
    tiff.set([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00], 0);
    dv.setUint16(8, 1, true);
    dv.setUint16(10, 0x5741, true);
    dv.setUint16(12, 7, true);
    dv.setUint32(14, jsonBytes.length, true);
    dv.setUint32(18, 26, true);
    dv.setUint32(22, 0, true);
    tiff.set(jsonBytes, 26);
    return tiff;
  }

  function extractBitstreamChunks(webpBytes) {
    const parsed = readChunks(webpBytes);
    const kept = [];
    let hasAlpha = false;
    for (const c of parsed) {
      if (c.fourcc === 'ALPH') {
        hasAlpha = true;
        kept.push(makeChunk('ALPH', c.data));
      } else if (c.fourcc === 'VP8 ' || c.fourcc === 'VP8L') {
        if (c.fourcc === 'VP8L') hasAlpha = true;
        kept.push(makeChunk(c.fourcc, c.data));
      }
    }
    return { bitstream: concatArrays(kept), hasAlpha };
  }

  function write24LE(buf, off, val) {
    buf[off] = val & 0xff;
    buf[off + 1] = (val >> 8) & 0xff;
    buf[off + 2] = (val >> 16) & 0xff;
  }

  function buildStillWebp(webpBytes, side, exifBytes) {
    const { bitstream, hasAlpha } = extractBitstreamChunks(webpBytes);
    const vp8x = new Uint8Array(10);
    vp8x[0] = 0x08 | (hasAlpha ? 0x10 : 0x00);
    write24LE(vp8x, 4, side - 1);
    write24LE(vp8x, 7, side - 1);
    return wrapRiffWebp([makeChunk('VP8X', vp8x), bitstream, makeChunk('EXIF', exifBytes)]);
  }

  function buildAnimatedWebp(frames, side, exifBytes) {
    const anyAlpha = frames.some((f) => f.hasAlpha);
    const vp8x = new Uint8Array(10);
    vp8x[0] = 0x02 | 0x08 | (anyAlpha ? 0x10 : 0x00);
    write24LE(vp8x, 4, side - 1);
    write24LE(vp8x, 7, side - 1);

    const anim = new Uint8Array(6);
    const chunks = [makeChunk('VP8X', vp8x), makeChunk('ANIM', anim)];

    for (const f of frames) {
      const hdr = new Uint8Array(16);
      write24LE(hdr, 6, side - 1);
      write24LE(hdr, 9, side - 1);
      write24LE(hdr, 12, Math.max(20, Math.round(f.durationMs || 80)));
      hdr[15] = 0x02;
      const payload = concatArrays([hdr, f.bitstream]);
      chunks.push(makeChunk('ANMF', payload));
    }
    chunks.push(makeChunk('EXIF', exifBytes));
    return wrapRiffWebp(chunks);
  }

  // ------------------------------------------------------------------ Image Processing: BG Removal, Outline, Meme Text
  function removeBackgroundFromImageData(imgData, tolerance = 42) {
    const { width: w, height: h, data } = imgData;
    const total = w * h;
    if (!total) return imgData;

    const corners = [0, w - 1, (h - 1) * w, h * w - 1];
    let rSum = 0, gSum = 0, bSum = 0, count = 0;
    for (const idx of corners) {
      const p = idx * 4;
      if (data[p + 3] > 20) {
        rSum += data[p];
        gSum += data[p + 1];
        bSum += data[p + 2];
        count++;
      }
    }
    if (!count) return imgData;
    const bgR = rSum / count;
    const bgG = gSum / count;
    const bgB = bSum / count;

    const maxDist = Math.max(10, Number(tolerance) || 42) * 1.732;
    const softEdge = maxDist * 0.72;
    const isGreenScreen = bgG > 105 && bgG - Math.max(bgR, bgB) > 40;
    const isBlueScreen = !isGreenScreen && bgB > 105 && bgB - Math.max(bgR, bgG) > 40;

    if (isGreenScreen || isBlueScreen) {
      const tol = Math.max(12, Math.min(110, Number(tolerance) || 42));
      const minDom = Math.max(18, 92 - tol * 0.65);
      const hardDom = minDom + 28;
      for (let idx = 0; idx < total; idx++) {
        const p = idx * 4;
        if (data[p + 3] <= 10) continue;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const dom = isGreenScreen ? g - Math.max(r, b) : b - Math.max(r, g);
        const dr = r - bgR;
        const dg = g - bgG;
        const db = b - bgB;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        const primary = isGreenScreen ? g : b;

        if (dist <= softEdge || (dom >= hardDom && primary > 70)) {
          data[p + 3] = 0;
        } else if (dist <= maxDist || (dom >= minDom && primary > 60)) {
          const ratioDist = dist <= maxDist ? (dist - softEdge) / Math.max(1, maxDist - softEdge) : 1;
          const ratioDom = dom >= minDom ? 1 - (dom - minDom) / Math.max(1, hardDom - minDom) : 1;
          const keep = Math.max(0, Math.min(1, Math.min(ratioDist, ratioDom)));
          data[p + 3] = Math.round(data[p + 3] * keep);
          // Despill edge halo
          if (isGreenScreen && g > Math.max(r, b)) data[p + 1] = Math.max(r, b);
          else if (isBlueScreen && b > Math.max(r, g)) data[p + 2] = Math.max(r, g);
        }
      }
      return imgData;
    }

    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0, tail = 0;

    const pushIfMatch = (idx) => {
      if (visited[idx]) return;
      const p = idx * 4;
      if (data[p + 3] <= 10) {
        visited[idx] = 1;
        queue[tail++] = idx;
        return;
      }
      const dr = data[p] - bgR;
      const dg = data[p + 1] - bgG;
      const db = data[p + 2] - bgB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist <= maxDist) {
        visited[idx] = 1;
        if (dist <= softEdge) {
          data[p + 3] = 0;
        } else {
          const ratio = (dist - softEdge) / Math.max(1, maxDist - softEdge);
          data[p + 3] = Math.round(data[p + 3] * ratio);
        }
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      pushIfMatch(x);
      pushIfMatch((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      pushIfMatch(y * w);
      pushIfMatch(y * w + (w - 1));
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) pushIfMatch(idx - 1);
      if (x < w - 1) pushIfMatch(idx + 1);
      if (y > 0) pushIfMatch(idx - w);
      if (y < h - 1) pushIfMatch(idx + w);
    }
    return imgData;
  }

  function applyStickerOutline(imgData, radiusPx = 5) {
    const { width: w, height: h, data } = imgData;
    const r = Math.max(2, Math.round(radiusPx));
    const r2 = r * r;
    const alphaCopy = new Uint8Array(w * h);
    for (let i = 0; i < alphaCopy.length; i++) alphaCopy[i] = data[i * 4 + 3];

    for (let y = 0; y < h; y++) {
      const yMin = Math.max(0, y - r);
      const yMax = Math.min(h - 1, y + r);
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (alphaCopy[idx] >= 200) continue;
        const xMin = Math.max(0, x - r);
        const xMax = Math.min(w - 1, x + r);
        let hit = false;
        for (let ny = yMin; ny <= yMax && !hit; ny++) {
          const dy = ny - y;
          for (let nx = xMin; nx <= xMax; nx++) {
            const dx = nx - x;
            if (dx * dx + dy * dy <= r2 && alphaCopy[ny * w + nx] >= 140) {
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          const p = idx * 4;
          if (alphaCopy[idx] < 40) {
            data[p] = 255;
            data[p + 1] = 255;
            data[p + 2] = 255;
            data[p + 3] = 255;
          } else {
            // Blend edge anti-aliasing over white
            const a = alphaCopy[idx] / 255;
            data[p] = Math.round(data[p] * a + 255 * (1 - a));
            data[p + 1] = Math.round(data[p + 1] * a + 255 * (1 - a));
            data[p + 2] = Math.round(data[p + 2] * a + 255 * (1 - a));
            data[p + 3] = 255;
          }
        }
      }
    }
    return imgData;
  }

  function drawMemeText(ctx, side, { topText = '', bottomText = '', textColor = '#ffffff' } = {}) {
    const top = String(topText || '').trim().toUpperCase();
    const bot = String(bottomText || '').trim().toUpperCase();
    if (!top && !bot) return;

    const fontSize = Math.max(18, Math.round(side * 0.105));
    ctx.save();
    ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.16));
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = textColor || '#ffffff';

    const maxW = side * 0.9;
    if (top) {
      ctx.textBaseline = 'top';
      ctx.strokeText(top, side / 2, side * 0.04, maxW);
      ctx.fillText(top, side / 2, side * 0.04, maxW);
    }
    if (bot) {
      ctx.textBaseline = 'bottom';
      ctx.strokeText(bot, side / 2, side * 0.96, maxW);
      ctx.fillText(bot, side / 2, side * 0.96, maxW);
    }
    ctx.restore();
  }

  function drawCroppedFrame(ctx, source, side, opts = {}, tSec = 0) {
    const {
      cropNorm = { x: 0, y: 0 },
      zoom = 1,
      flipH = false,
      bgColor = '#0d1117',
      motion = 'none',
      removeBg = false,
      bgTolerance = 42,
      outline = false,
      eraseMask = null,
      topText = '',
      bottomText = '',
      textColor = '#ffffff',
    } = opts;

    if (bgColor === 'transparent' || removeBg) {
      ctx.clearRect(0, 0, side, side);
    } else {
      ctx.fillStyle = bgColor || '#0d1117';
      ctx.fillRect(0, 0, side, side);
    }

    const iw = source.naturalWidth || source.videoWidth || source.displayWidth || source.width || side;
    const ih = source.naturalHeight || source.videoHeight || source.displayHeight || source.height || side;
    const baseSide = Math.min(iw, ih);
    const z = Math.max(1, Math.min(2.5, Number(zoom) || 1));
    const cropSide = baseSide / z;
    const ox = (((cropNorm?.x ?? 0) + 1) / 2) * (iw - cropSide);
    const oy = (((cropNorm?.y ?? 0) + 1) / 2) * (ih - cropSide);

    ctx.save();
    if (motion === 'zoom') {
      const s = 1 + 0.14 * Math.abs(Math.sin(tSec * Math.PI));
      ctx.translate(side / 2, side / 2);
      ctx.scale(s, s);
      ctx.translate(-side / 2, -side / 2);
    } else if (motion === 'bounce') {
      ctx.translate(0, -(side * 0.045) * Math.abs(Math.sin(tSec * 6)));
    } else if (motion === 'shake') {
      ctx.translate(side * 0.032 * Math.sin(tSec * 28), side * 0.032 * Math.cos(tSec * 33));
    } else if (motion === 'spin') {
      ctx.translate(side / 2, side / 2);
      ctx.rotate(tSec * Math.PI);
      ctx.translate(-side / 2, -side / 2);
    }
    if (flipH) {
      ctx.translate(side, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, ox, oy, cropSide, cropSide, 0, 0, side, side);
    ctx.restore();

    if (eraseMask) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(eraseMask, 0, 0, side, side);
      ctx.restore();
    }

    if (removeBg) {
      const imgData = ctx.getImageData(0, 0, side, side);
      removeBackgroundFromImageData(imgData, bgTolerance);
      if (outline) {
        applyStickerOutline(imgData, Math.max(2, Math.round((side / 512) * 5)));
      }
      ctx.putImageData(imgData, 0, 0);
    }

    drawMemeText(ctx, side, { topText, bottomText, textColor });
  }

  function detectContainerMime(bytes, fallback = 'image/gif') {
    if (!bytes || bytes.length < 12) return fallback;
    const h4 = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    if (h4 === 'GIF8') return 'image/gif';
    if (h4 === 'RIFF' && String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === 'WEBP') return 'image/webp';
    if (String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]) === 'ftyp') return 'video/mp4';
    if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return 'video/webm';
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
    return fallback;
  }

  async function captureBitmaps({ mediaFile, mediaKind, durationSec, fps, opts, onProgress }) {
    const dur = Math.max(0.4, Math.min(10, Number(durationSec) || 3));
    const count = Math.max(2, Math.round(dur * fps));
    const frameDurMs = Math.round((dur * 1000) / count);

    if (mediaKind === 'image') {
      const bmp = await createImageBitmap(mediaFile);
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({ source: bmp, closeSource: i === count - 1, tSec: (i / count) * dur, durationMs: frameDurMs });
      }
      return list;
    }

    let videoSourceFile = mediaFile;
    if (mediaKind === 'gif') {
      const rawBuf = await mediaFile.arrayBuffer();
      const actualMime = detectContainerMime(new Uint8Array(rawBuf), mediaFile.type || 'image/gif');

      if (actualMime.startsWith('video/')) {
        videoSourceFile = new Blob([rawBuf], { type: actualMime });
      } else {
        if (typeof ImageDecoder !== 'undefined') {
          let decoder = null;
          try {
            decoder = new ImageDecoder({ data: rawBuf, type: actualMime });
            await decoder.tracks.ready;
            const track = decoder.tracks.selectedTrack;
            const frameCount = Math.max(1, track?.frameCount || 1);
            const decoded = [];
            let totalGifMs = 0;
            for (let i = 0; i < frameCount; i++) {
              const res = await decoder.decode({ frameIndex: i });
              const dMs = Math.max(20, Math.round((res.image.duration || 80_000) / 1000));
              totalGifMs += dMs;
              decoded.push({ frame: res.image, dMs });
            }
            decoder.close();

            if (decoded.length) {
              const list = [];
              for (let i = 0; i < count; i++) {
                const targetMs = (i * frameDurMs) % Math.max(20, totalGifMs);
                let acc = 0;
                let chosen = decoded[0].frame;
                for (const d of decoded) {
                  acc += d.dMs;
                  if (targetMs <= acc) { chosen = d.frame; break; }
                }
                list.push({
                  source: chosen,
                  closeSource: false,
                  tSec: (i / count) * dur,
                  durationMs: frameDurMs,
                  _cleanupList: i === count - 1 ? decoded : null,
                });
                onProgress?.(0.1 + 0.35 * (i / count));
              }
              return list;
            }
          } catch {
            try { decoder?.close(); } catch {}
          }
        }

        // Fallback when ImageDecoder cannot parse track metadata
        const bmp = await createImageBitmap(new Blob([rawBuf], { type: actualMime }));
        const list = [];
        for (let i = 0; i < count; i++) {
          list.push({ source: bmp, closeSource: i === count - 1, tSec: (i / count) * dur, durationMs: frameDurMs });
        }
        return list;
      }
    }

    const vid = document.createElement('video');
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = "auto";
    vid.style.cssText="position:fixed;left:-9999px;width:2px;height:2px";
    document.body.appendChild(vid);
    const url = URL.createObjectURL(videoSourceFile);
    await new Promise((res, rej) => {
      const timer=setTimeout(()=>rej(new Error('Tiempo agotado al abrir el video')),15000);
      vid.onloadeddata=()=>{clearTimeout(timer);res()};
      vid.onerror=()=>{clearTimeout(timer);rej(new Error('No se pudo leer el video'))};
      vid.src=url;
    });

    const vDur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : dur;
    const bitmaps = [];
    try {
      for (let i = 0; i < count; i++) {
        const t = ((i * frameDurMs) / 1000) % vDur;
        if(Math.abs(vid.currentTime-t)>0.002) await new Promise((res,rej) => {
          const done=()=>{clearTimeout(to);res()}; const to=setTimeout(()=>{vid.removeEventListener('seeked',done);rej(new Error('No se pudo extraer el fotograma '+(i+1)))},3000);
          vid.addEventListener('seeked',done,{once:true});vid.currentTime=t;
        });
        // Snapshot decoded pixels rather than constructing a bitmap from a video element.
        const deadline=performance.now()+5000;
        while(vid.seeking || vid.readyState<2 || !vid.videoWidth){
          if(performance.now()>deadline)throw Error('Fotograma '+(i+1)+' no disponible');
          await new Promise(r=>setTimeout(r,40));
        }
        const bmp=document.createElement('canvas');
        bmp.width=vid.videoWidth; bmp.height=vid.videoHeight;
        bmp.getContext('2d').drawImage(vid,0,0);
        bitmaps.push({ source: bmp, closeSource: true, tSec: 0, durationMs: frameDurMs });
        onProgress?.(0.1 + 0.35 * (i / count));
      }
      return bitmaps;
    } finally {
      vid.pause(); vid.remove(); URL.revokeObjectURL(url);
    }
  }

  async function encodeVisualToWebp({
    mediaFile,
    mediaKind,
    cropNorm,
    zoom = 1,
    flipH = false,
    bgColor = '#0d1117',
    removeBg = false,
    bgTolerance = 42,
    outline = false,
    eraseMask = null,
    topText = '',
    bottomText = '',
    textColor = '#ffffff',
    motion = 'none',
    durationSec = 3,
    soundSha256 = '',
    packName = '',
    publisher = '',
    onProgress,
  }) {
    const exifBytes = await buildWhatsAppExif({ packName, publisher, soundSha256 });
    const isAnimated = mediaKind === 'gif' || mediaKind === 'video' || (mediaKind === 'image' && motion !== 'none');
    const opts = { cropNorm, zoom, flipH, bgColor, motion, removeBg, bgTolerance, outline, eraseMask, topText, bottomText, textColor };

    if (!isAnimated) {
      const side = 512;
      const bmp = await createImageBitmap(mediaFile);
      try {
        const canvas = new OffscreenCanvas(side, side);
        const ctx = canvas.getContext('2d', { willReadFrequently: removeBg });
        drawCroppedFrame(ctx, bmp, side, { ...opts, motion: 'none' }, 0);
        const rawBlob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.85 });
        const rawBytes = new Uint8Array(await rawBlob.arrayBuffer());
        const outBytes = buildStillWebp(rawBytes, side, exifBytes);
        return { webpBlob: new Blob([outBytes], { type: 'image/webp' }), side, isAnimated: false };
      } finally {
        bmp.close();
      }
    }

    const attempts = [
      { side: 512, fps: 8, quality: 0.72 },
      { side: 384, fps: 8, quality: 0.65 },
      { side: 320, fps: 8, quality: 0.58 },
      { side: 256, fps: 8, quality: 0.50 },
      { side: 256, fps: 8, quality: 0.36 },
    ];

    const baseFps = 8;
    const rawFrames = await captureBitmaps({ mediaFile, mediaKind, durationSec, fps: baseFps, opts, onProgress });

    try {
      for (let a = 0; a < attempts.length; a++) {
        const { side, fps, quality } = attempts[a];
        const step = Math.max(1, Math.round(baseFps / fps));
        const sampled = rawFrames.filter((_, idx) => idx % step === 0);
        const canvas = new OffscreenCanvas(side, side);
        const ctx = canvas.getContext('2d', { willReadFrequently: removeBg });
        const encodedFrames = [];

        for (let i = 0; i < sampled.length; i++) {
          const rf = sampled[i];
          drawCroppedFrame(ctx, rf.source, side, opts, rf.tSec);
          const b = await canvas.convertToBlob({ type: 'image/webp', quality });
          const { bitstream, hasAlpha } = extractBitstreamChunks(new Uint8Array(await b.arrayBuffer()));
          encodedFrames.push({ bitstream, hasAlpha, durationMs: rf.durationMs * step });
          onProgress?.(0.5+0.45*(a+(i+1)/sampled.length)/attempts.length);
        }

        const outBytes = buildAnimatedWebp(encodedFrames, side, exifBytes);
        onProgress?.(0.5 + 0.45 * ((a + 1) / attempts.length));
        if (outBytes.length <= MAX_WEBP_BYTES || a === attempts.length - 1) {
          if (outBytes.length > MAX_WEBP_BYTES) {
            throw new Error(`El sticker animado pesa ${Math.round(outBytes.length / 1024)} KB (máx. 950 KB). Reduce la duración.`);
          }
          return { webpBlob: new Blob([outBytes], { type: 'image/webp' }), side, isAnimated: true };
        }
      }
    } finally {
      for (const rf of rawFrames) {
        if (rf.closeSource && rf.source?.close) {
          try { rf.source.close(); } catch {}
        }
        if (rf._cleanupList) {
          for (const d of rf._cleanupList) {
            try { d.frame.close(); } catch {}
          }
        }
      }
    }
  }

  window.SCSCodec = {
    encodeAudioToOggOpus,
    encodeVisualToWebp,
    renderAudioSegment,
    removeBackgroundFromImageData,
    applyStickerOutline,
    drawMemeText,
    _internals: {
      oggCrc32,
      buildOggOpus,
      buildOpusHead,
      buildOpusTags,
      buildWhatsAppExif,
      buildStillWebp,
      buildAnimatedWebp,
      readChunks,
      removeBackgroundFromImageData,
      applyStickerOutline,
      detectContainerMime,
    },
  };
})();
