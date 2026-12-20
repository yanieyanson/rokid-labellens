import wx from 'wx';
import { CARE_SYSTEM_PROMPT, BUY_SYSTEM_PROMPT, careUserPrompt, buyUserPrompt } from './prompts.js';
import { parseCareResponse } from './parse-care.js';
import { fixtureCareJson, getFixture } from '../simulator/fixtures.js';

function errorMessage(error) {
  if (!error) return 'Unknown error';
  if (typeof error === 'string') return error;
  if (error.message) return error.message;
  if (error.errMsg) return error.errMsg;
  return String(error);
}

function toArrayBuffer(data) {
  if (!data) return null;
  if (data instanceof ArrayBuffer) return data;
  if (ArrayBuffer.isView(data)) {
    return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  }
  return null;
}

export function createCamera() {
  if (!wx || !wx.media || typeof wx.media.createCameraContext !== 'function') {
    return null;
  }
  try {
    return wx.media.createCameraContext();
  } catch (_error) {
    return null;
  }
}

export async function takeTelephotoPhoto(camera) {
  const context = camera || createCamera();
  if (!context || typeof context.takePhoto !== 'function') {
    throw new Error('Camera is unavailable. Use a labelled Studio sample, or retry on glasses.');
  }

  try {
    return await context.takePhoto({ mode: 'telephoto', quality: 'high' });
  } catch (firstError) {
    try {
      return await context.takePhoto({ quality: 'high' });
    } catch (secondError) {
      throw new Error(errorMessage(secondError) || errorMessage(firstError));
    }
  }
}

export async function photoToDataUrl(photoPayload) {
  if (!photoPayload) {
    throw new Error('No photo to read.');
  }

  if (typeof photoPayload === 'string' && photoPayload.indexOf('data:') === 0) {
    return photoPayload;
  }

  if (photoPayload.data && photoPayload.mimeType) {
    const buffer = toArrayBuffer(photoPayload.data);
    if (!buffer) {
      throw new Error('Photo bytes are unreadable.');
    }
    if (!wx || typeof wx.arrayBufferToBase64 !== 'function') {
      throw new Error('Cannot encode the photo.');
    }
    return `data:${photoPayload.mimeType};base64,${wx.arrayBufferToBase64(buffer)}`;
  }

  if (typeof photoPayload.arrayBuffer === 'function') {
    const buffer = await photoPayload.arrayBuffer();
    const mimeType = photoPayload.type || 'image/jpeg';
    return `data:${mimeType};base64,${wx.arrayBufferToBase64(buffer)}`;
  }

  throw new Error('Photo result is missing image data.');
}

export function speak(text) {
  const line = String(text || '').trim();
  if (!line) return false;
  try {
    if (typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined') {
      const utterance = new SpeechSynthesisUtterance(line);
      utterance.voice = 'English_Trustworthy_Man';
      speechSynthesis.speak(utterance, 'immediate');
      return true;
    }
    if (wx && wx.speech && typeof wx.speech.playTTS === 'function') {
      wx.speech.playTTS(line);
      return true;
    }
  } catch (_error) {
    return false;
  }
  return false;
}

export function createRecognizer(handlers = {}) {
  if (typeof SpeechRecognition === 'undefined') {
    return null;
  }
  const recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onstart = () => handlers.onStart && handlers.onStart();
  recognition.onresult = (event) => {
    const transcript =
      event &&
      event.results &&
      event.results[0] &&
      event.results[0][0] &&
      event.results[0][0].transcript
        ? event.results[0][0].transcript
        : '';
    if (handlers.onResult) handlers.onResult(transcript);
  };
  recognition.onerror = (event) => {
    const message = event && event.message ? event.message : 'Speech recognition failed.';
    if (handlers.onError) handlers.onError(message);
  };
  recognition.onend = () => handlers.onEnd && handlers.onEnd();
  return recognition;
}

export function stopRecognizer(recognition) {
  if (!recognition) return;
  try {
    recognition.abort();
  } catch (_error) {}
}

function languageModelApi() {
  if (typeof LanguageModel !== 'undefined') {
    return LanguageModel;
  }
  return null;
}

export async function ensureModelSession(systemPrompt) {
  const api = languageModelApi();
  if (!api || typeof api.availability !== 'function' || typeof api.create !== 'function') {
    throw new Error('LanguageModel is unavailable in this host.');
  }
  const availability = await api.availability();
  if (availability !== 'available') {
    throw new Error('LanguageModel is unavailable in this host.');
  }
  return api.create({
    initialPrompts: [{ role: 'system', content: systemPrompt }],
  });
}

export function buildVisionMessages(text, imageUrls) {
  const content = [{ type: 'text', text }];
  for (const url of imageUrls || []) {
    if (!url) {
      throw new Error('Image URL is empty.');
    }
    content.push({ type: 'image_url', image_url: { url } });
  }
  return [{ role: 'user', content }];
}

export async function analyzeCarePhotos(options = {}) {
  const {
    mode = 'care',
    labelDataUrl,
    garmentDataUrl,
    sampleId,
    session,
  } = options;

  if (sampleId) {
    const fixture = getFixture(sampleId);
    return {
      sample: true,
      fixtureId: fixture.id,
      parsed: parseCareResponse(fixtureCareJson(fixture.id)),
      raw: fixtureCareJson(fixture.id),
    };
  }

  if (!labelDataUrl) {
    throw new Error('Take a care-label photo before analysis.');
  }

  const ownedSession = session || await ensureModelSession(mode === 'buy' ? BUY_SYSTEM_PROMPT : CARE_SYSTEM_PROMPT);
  const prompt = mode === 'buy'
    ? buyUserPrompt({ hasGarmentPhoto: Boolean(garmentDataUrl) })
    : careUserPrompt({ hasGarmentPhoto: Boolean(garmentDataUrl) });
  const images = garmentDataUrl ? [labelDataUrl, garmentDataUrl] : [labelDataUrl];
  const raw = await ownedSession.prompt(buildVisionMessages(prompt, images));
  return {
    sample: false,
    fixtureId: '',
    parsed: parseCareResponse(raw),
    raw,
    session: ownedSession,
  };
}

export function navigateTo(url) {
  wx.navigateTo({ url });
}

export function navigateBack() {
  wx.navigateBack();
}

export { errorMessage };
