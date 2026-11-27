// Integrates with WhatsApp Web internal modules (MAIN world) to enable sound stickers,
// upload Ogg/Opus audio, and send the WebP sticker with attached `stickerAudio`.
(() => {
  const SOUND_PROPS = [
    'sound_stickers_consumption_enabled',
    'sound_stickers_creation_enabled',
    'sound_stickers_audio_playing_enabled',
  ];

  function ns(name) {
    if (typeof window.importNamespace === 'function') {
      try {
        const m = window.importNamespace(name);
        if (m) return m;
      } catch {
        // fallback to window.require
      }
    }
    if (typeof window.require !== 'function') {
      throw new Error('Cargador de módulos de WhatsApp Web no disponible todavía');
    }
    const m=window.require(name); if(!m)throw new Error(`Módulo ${name} no disponible`); return m;
  }

  function def(name) {
    const m = ns(name);
    return m && m.default !== undefined ? m.default : m;
  }

  async function loadLazy(name, timeoutMs = 15000) {
    try {
      return ns(name);
    } catch {
      // module not yet loaded
    }
    if (typeof window.requireLazy !== 'function') {
      throw new Error(`Módulo ${name} no disponible`);
    }
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Tiempo agotado cargando ${name}`)), timeoutMs);
      window.requireLazy([name], () => {
        clearTimeout(timer);
        resolve();
      });
    });
    return ns(name);
  }

  function enableSoundStickers() {
    try {
      const AB = ns('WAWebABProps');
      const orig = AB.getABPropConfigValue;
      if (typeof orig === 'function' && !orig.__scsPatched) {
        const patched = function (prop) {
          if (SOUND_PROPS.includes(prop)) return true;
          return orig.apply(this, arguments);
        };
        patched.__scsPatched = true;
        AB.getABPropConfigValue = patched;
      }
    } catch {
      // ignore if ABProps unavailable
    }

    try {
      const gating = ns('WAWebSoundStickerGating');
      if (gating.isSoundStickerConsumptionEnabled?.() !== true) {
        gating.isSoundStickerConsumptionEnabled = () => true;
      }
      if (gating.isSoundStickerCreationEnabled?.() !== true) {
        gating.isSoundStickerCreationEnabled = () => true;
      }
      if (gating.isSoundStickerPlaybackEnabled?.() !== true) {
        gating.isSoundStickerPlaybackEnabled = () => true;
      }
      return (
        gating.isSoundStickerCreationEnabled() === true &&
        gating.isSoundStickerConsumptionEnabled() === true
      );
    } catch {
      return false;
    }
  }

  function toBase64(val) {
    if (val == null || typeof val === 'string') return val;
    const bytes = val instanceof ArrayBuffer ? new Uint8Array(val) : new Uint8Array(val.buffer || val);
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }

  async function sha256Base64(bytes) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const arr = new Uint8Array(digest);
    let s = '';
    for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
    return btoa(s);
  }

  function getActiveChat() {
    return ns('WAWebChatCollection').ChatCollection.getActive() || null;
  }

  function listChats(limit = 60) {
    try {
      const CC = ns('WAWebChatCollection').ChatCollection;
      const arr = typeof CC.getModelsArray === 'function' ? CC.getModelsArray() : (CC.models || []);
      return arr
        .filter((c) => c && c.id && (c.id.server === 'g.us' || c.id.server === 'c.us' || c.id.server === 'lid'))
        .sort((a, b) => {
          const ag = a.id?.isGroup?.() ? 1 : 0;
          const bg = b.id?.isGroup?.() ? 1 : 0;
          if (ag !== bg) return bg - ag;
          return (Number(b.t) || 0) - (Number(a.t) || 0);
        })
        .slice(0, limit)
        .map((c) => ({
          id: String(c.id._serialized || c.id),
          name: String(c.formattedTitle || c.name || c.id.user || 'Chat'),
          isGroup: Boolean(c.id?.isGroup?.() || c.id?.server === 'g.us'),
        }));
    } catch (e) {
      throw new Error('No se pudieron cargar los chats: '+e.message);
    }
  }

  function getChatById(chatId) {
    if (!chatId) return null;
    try {
      const CC = ns('WAWebChatCollection').ChatCollection;
      return CC.get(chatId) || (typeof CC.getModelsArray==='function'?CC.getModelsArray():CC.models||[]).find(c=>String(c.id?._serialized||c.id)===chatId) || null;
    } catch {
      return null;
    }
  }

  function extractInviteCode(input) {
    const raw = String(input || '').trim();
    if (!raw) return '';
    if (raw.includes('ly.4rever.cc/stickergrupo')) return 'LA0LHKimcjiIpMFJIM6ile';
    const m = raw.match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]{10,})/);
    if (m) return m[1];
    if (/^[A-Za-z0-9_-]{10,}$/.test(raw)) return raw;
    return '';
  }

  async function resolveGroupByInvite(inviteCode) {
    if (!inviteCode) throw new Error('Enlace de grupo inválido. Usa un enlace de chat.whatsapp.com');
    const CC = ns('WAWebChatCollection').ChatCollection;

    // 1. Check if already in ChatCollection with matching inviteCode
    const models = typeof CC.getModelsArray === 'function' ? CC.getModelsArray() : (CC.models || []);
    const existing = models.find((c) => c?.groupMetadata?.inviteCode === inviteCode);
    if (existing) return existing;

    // 2. Query invite info via WAWebGroupInviteJob (and join if needed)
    let job = null;
    try { job = ns('WAWebGroupInviteJob'); } catch {
      try { job = await loadLazy('WAWebGroupInviteJob'); } catch {}
    }

    if (job && typeof job.queryGroupInviteInfo === 'function') {
      try {
        const info = await job.queryGroupInviteInfo(inviteCode);
        const gid = info?.id?._serialized || info?.id;
        if (gid) {
          const chat = CC.get(gid) || CC.get(String(gid));
          if (chat) return chat;
        }
      } catch {
        // continue to join attempt or friendly error
      }
    }

    if (job && typeof job.joinGroupViaInvite === 'function') {
      try {
        const res = await job.joinGroupViaInvite(inviteCode);
        const gid = res?.gid?._serialized || res?.gid || res?.id?._serialized || res?.id;
        if (gid) {
          const chat = CC.get(gid) || CC.get(String(gid));
          if (chat) return chat;
        }
      } catch {
        // fall through to friendly message
      }
    }

    throw new Error('Primero únete al grupo con el botón "Unirme al grupo" y vuelve a intentar.');
  }

  async function getSelfChat() {
    const Me = ns('WAWebUserPrefsMeUser');
    const CC = ns('WAWebChatCollection').ChatCollection;
    const getters = ['getMaybeMePnUser', 'getMeUserOrThrow', 'getMaybeMeLidUser'];
    let firstWid = null;
    for (const g of getters) {
      try {
        const wid = Me[g]?.();
        if (!wid) continue;
        firstWid = firstWid || wid;
        const c = CC.get(wid) || CC.get(String(wid._serialized || wid));
        if (c) return c;
      } catch {
        // try next getter
      }
    }
    if (!firstWid) throw new Error('No se pudo identificar tu chat propio');
    const r = await ns('WAWebFindChatAction').findOrCreateLatestChat(firstWid, 'forwardSelectedModals');
    return r && (r.chat || r);
  }

  const noopQpl = new Proxy({}, { get: () => () => undefined });

  async function uploadOggAudio(oggBlob, seconds, chat) {
    const MEDIA_TYPES = ns('WAWebMmsMediaTypes').MEDIA_TYPES;
    let uploadOrigin = 1;
    try {
      uploadOrigin = def('WAWebMediaGetUploadOriginForChat')(chat);
    } catch {
      // default origin 1
    }

    const params = {
      blob: oggBlob,
      type: MEDIA_TYPES.AUDIO,
      signal: new AbortController().signal,
      uploadQpl: noopQpl,
      uploadOrigin,
      fileOrigin: undefined,
      userUploadAttemptCount: 0,
      forwardedFromWeb: false,
      isViewOnce: false,
      isHdPhoto: false,
    };

    let res;
    try {
      const metrics = def('WAWebCreateMediaUploadMetrics')(params);
      res = await def('WAWebUploadManagerMainThread').encryptAndUpload(params, metrics);
    } catch {
      res = await def('WAWebUploadManager').encryptAndUpload(params);
    }

    const bytes = new Uint8Array(await oggBlob.arrayBuffer());
    const filehash = await sha256Base64(bytes);
    const stickerAudio = {
      deprecatedMms3Url: res.url || undefined,
      directPath: res.directPath,
      mediaKey: toBase64(res.mediaKey),
      mediaKeyTimestamp: res.mediaKeyTimestamp,
      filehash,
      encFilehash: toBase64(res.encFilehash),
      size: bytes.length,
      mimetype: 'audio/ogg; codecs=opus',
      duration: Math.max(1, Math.round(seconds)),
    };

    const valid = ns('WAWebSoundStickerUtils').isCompleteStickerAudio(stickerAudio);
    if (valid !== true) {
      throw new Error(`WhatsApp Web rechazó el audio subido (isCompleteStickerAudio=${valid})`);
    }
    return stickerAudio;
  }

  async function waitForAck(msg, timeoutMs = 30000) {
    const ACK = ns('WAWebAck').ACK;
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      let current=msg;try{current=ns('WAWebMsgCollection').MsgCollection.get(msg.id)||msg}catch{}
      const a = current.ack;
      if (a >= ACK.SENT) return a;
      if (a < 0) throw new Error(`Error al enviar el mensaje (ack ${a})`);
      await new Promise((r) => setTimeout(r, 300));
    }
    try{return ns('WAWebMsgCollection').MsgCollection.get(msg.id)?.ack??msg.ack}catch{return msg.ack}
  }

  async function openForwardDialog(msg) {
    const React = ns('react');
    const MM = ns('WAWebModalManager');
    const FL = await loadLazy('WAWebForwardMessageFlowLoadable');
    const SU = ns('WAWebStateUtils');
    let model = msg;
    try {
      model = ns('WAWebMsgCollection').MsgCollection.get(msg.id) || msg;
    } catch {
      // fallback to msg
    }
    const close = MM.closeModalManager || (() => MM.ModalManager.close());
    MM.ModalManager.open(
      React.createElement(FL.ForwardMessageFlowLoadable, {
        msgs: [SU.unproxy(model)],
        onClose: close,
        onForward: () => {},
      }),
      { transition: 'modal-flow' }
    );
  }

  async function sendSoundSticker({
    webpBlob,
    oggBlob,
    durationSec,
    isAnimated,
    side = 512,
    destino = 'abierto', // 'abierto' | 'propio' | 'grupo' | 'comunidad'
    chatId = '',
    groupLink = '',
    abrirReenviar = false,
    onProgress,
  }) {
    const prog = onProgress || (() => {});
    // Use account capabilities as provided by WhatsApp.

    prog('Buscando chat de destino…');
    let chat = null;
    if (destino === 'grupo') {
      chat = getChatById(chatId);
      if (!chat) throw new Error('Selecciona un grupo o chat de la lista');
    } else if (destino === 'comunidad') {
      const code = extractInviteCode(groupLink || 'https://ly.4rever.cc/stickergrupo');
      chat = await resolveGroupByInvite(code);
    } else {
      chat = destino === 'abierto' ? getActiveChat() : await getSelfChat();
    }
    if (!chat) {
      throw new Error(destino === 'abierto' ? 'Abre primero un chat en WhatsApp Web' : 'No se encontró tu chat propio');
    }

    prog('Subiendo audio Ogg/Opus a WhatsApp…');
    const stickerAudio = await uploadOggAudio(oggBlob, durationSec, chat);

    prog('Enviando sticker con sonido…');
    const Opaque = def('WAWebMediaOpaqueData');
    const MediaPrep = def('WAWebMediaPrep');
    const opaque = await Opaque.createFromData(webpBlob, 'image/webp');
    const data = {
      type: 'sticker',
      mediaBlob: opaque,
      mimetype: 'image/webp',
      size: webpBlob.size,
      fullWidth: side,
      fullHeight: side,
      isAnimated: Boolean(isAnimated),
      emojis: ['🔊'],
    };

    const prep = new MediaPrep('sticker', Promise.resolve(data));
    const res = await prep.sendToChat({ chat, options: { stickerAudio } });
    const OK = ns('WAWebSendMsgResultAction').SendMsgResult.OK;
    if (!res || res.messageSendResult !== OK) {
      throw new Error(`WhatsApp no pudo enviar el sticker (${res?.messageSendResult || 'error'})`);
    }

    if (abrirReenviar && res.msg) {
      prog('Esperando confirmación…');
      await waitForAck(res.msg);
      prog('Abriendo Reenviar…');
      await openForwardDialog(res.msg);
    }

    prog('Esperando confirmación de WhatsApp…');
    let ack=null; if(res.msg) { try { ack=await waitForAck(res.msg,20000); } catch(e) { throw e; } }
    return { chat, msg: res.msg, ack, confirmed:typeof ack==='number' && ack>=ns('WAWebAck').ACK.SENT }; 
  }

  window.SCSSender = {
    enableSoundStickers,
    sendSoundSticker,
    getActiveChat,
    listChats,
  };
})();
