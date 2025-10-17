let peer, recorder, ws;
let apiKey = '';
let localPc, localStream;

async function initPeer(sdp, key) {
  apiKey = key;
  peer = new RTCPeerConnection();
  peer.ontrack = (e) => {
    console.log('[STT] Nhận luồng audio tab.');
    startRecording(e.streams[0]);
  };
  await peer.setRemoteDescription({ type: 'offer', sdp });
  const ans = await peer.createAnswer();
  await peer.setLocalDescription(ans);
  return ans.sdp;
}

async function startRecording(stream) {
  ws = new WebSocket(
    'wss://api.deepgram.com/v1/listen?model=nova-2-general&language=en-US&punctuate=true',
    ['token', apiKey]
  );
  ws.onopen = () => {
    console.log('[STT] [offscreen] WebSocket mở, gửi audio lên Deepgram');
    recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
    recorder.ondataavailable = async (e) => {
      if (e.data && e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
        const buf = await e.data.arrayBuffer();
        ws.send(buf);
      }
    };
    recorder.start(500);
  };
  ws.onmessage = (m) => {
    try {
      const data = JSON.parse(m.data);
      const alt = data.channel?.alternatives?.[0];
      if (alt?.transcript) {
        const text = (data.is_final ? '[FINAL] ' : '[PART] ') + alt.transcript;
        chrome.runtime.sendMessage({ type: 'STT_TEXT', text });
      }
    } catch (_) {}
  };
  ws.onerror = (e) => console.error('[STT] [offscreen] WS Error', e);
  ws.onclose = () => console.log('[STT] [offscreen] WS đóng.');
}

chrome.runtime.onMessage.addListener(async (msg, sender, sendResponse) => {
  if (msg.type === 'START_DEEPGRAM') {
    try {
      console.log('[STT] [offscreen] Nhận START_DEEPGRAM');
      // Nhận streamId từ background (desktopCapture)
      const streamId = msg.streamId;
      if (!streamId) throw new Error('Thiếu streamId từ background');
      apiKey = msg.apiKey;
      // Lấy stream qua getUserMedia với chromeMediaSourceId
      localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: 'desktop',
            chromeMediaSourceId: streamId
          }
        },
        video: false
      });
      // Khi có stream, khởi động thẳng MediaRecorder + Deepgram
      await startRecording(localStream);
      sendResponse({ ok: true });
    } catch (e) {
      console.error('[STT] [offscreen] Lỗi START_DEEPGRAM:', e);
      sendResponse({ ok: false, error: String(e) });
    }
    return true; // keep channel open
  }
  if (msg.type === 'INIT_DEEPGRAM') {
    console.log('[STT] [offscreen] Nhận INIT_DEEPGRAM');
    const sdp = await initPeer(msg.sdp, msg.apiKey);
    sendResponse({ sdp });
  }
  if (msg.type === 'STOP_DEEPGRAM') {
    console.log('[STT] [offscreen] Nhận STOP_DEEPGRAM');
    recorder?.stop();
    ws?.close();
    peer?.close();
    localPc?.close();
    localStream?.getTracks().forEach(t => t.stop());
  }
});