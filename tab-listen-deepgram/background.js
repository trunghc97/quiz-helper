let isCapturing = false;
let captureStream;

// Cố định Deepgram API Key tại đây
// Thay chuỗi bên dưới bằng key thật của bạn dạng `dg_...`
const API_KEY = '59d1b49b97bd5312193efcbc3d5b8151c3361261';

async function ensureOffscreen() {
  const url = chrome.runtime.getURL('offscreen.html');
  const has = await chrome.offscreen.hasDocument();
  if (!has) {
    console.log('[STT] Offscreen chưa có, tạo mới...');
    await chrome.offscreen.createDocument({
      url,
      reasons: ['AUDIO_PLAYBACK', 'BLOBS'],
      justification: 'Capture tab audio and send to Deepgram.'
    });
    console.log('[STT] Offscreen đã được tạo.');
  } else {
    console.log('[STT] Offscreen đã tồn tại.');
  }
}

async function startCapture() {
  if (isCapturing) {
    console.log('[STT] Đã ở trạng thái đang nghe, bỏ qua yêu cầu bắt đầu.');
    return;
  }
  console.log('[STT] Nhận lệnh: bắt đầu nghe');
  try {
    await ensureOffscreen();
    // Đợi một nhịp nhỏ để offscreen khởi tạo script và listener
    await new Promise(r => setTimeout(r, 150));
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!activeTab?.id) throw new Error('Không tìm thấy tab đang hoạt động');
    // Sử dụng desktopCapture để lấy streamId của tab hiện tại
    const streamId = await new Promise((resolve) => {
      chrome.desktopCapture.chooseDesktopMedia(['tab', 'audio'], activeTab, (id) => {
        resolve(id || null);
      });
    });
    if (!streamId) throw new Error('Không lấy được streamId từ desktopCapture');
    const resp = await chrome.runtime.sendMessage({ type: 'START_DEEPGRAM', apiKey: API_KEY, streamId });
    if (resp?.ok) {
      console.log('[STT] Offscreen báo: đã bắt đầu capture + Deepgram');
    } else {
      console.warn('[STT] Offscreen phản hồi không như mong đợi:', resp);
    }
    isCapturing = true;
    chrome.action.setBadgeText({ text: 'REC' });
    console.log('[STT] Bắt đầu nghe tab...');
  } catch (e) {
    console.error('[STT] Lỗi khi bắt đầu nghe:', e);
    chrome.action.setBadgeText({ text: 'ERR' });
  }
}

async function stopCapture() {
  if (!isCapturing) {
    console.log('[STT] Không ở trạng thái nghe, bỏ qua yêu cầu dừng.');
    return;
  }
  console.log('[STT] Nhận lệnh: dừng nghe');
  await chrome.runtime.sendMessage({ type: 'STOP_DEEPGRAM' });
  isCapturing = false;
  chrome.action.setBadgeText({ text: '' });
  console.log('[STT] Dừng nghe.');
}

chrome.commands.onCommand.addListener((command) => {
  console.log('[STT] Nhận phím tắt:', command);
  if (command === 'toggle-transcribe') {
    isCapturing ? stopCapture() : startCapture();
  }
});

// Cho phép toggle bằng cách bấm vào icon extension như phương án dự phòng
chrome.action.onClicked.addListener(() => {
  console.log('[STT] Click icon extension → toggle');
  isCapturing ? stopCapture() : startCapture();
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'STT_TEXT') console.log('🗣️', msg.text);
});