<script def>
{
  "navigationBarTitleText": "CARE",
  "description": "Read a care label and show wash, stain, and dry-clean guidance."
}
</script>

<script setup>
import {
  createCamera,
  takeTelephotoPhoto,
  photoToDataUrl,
  analyzeCarePhotos,
  speak,
  createRecognizer,
  stopRecognizer,
  navigateBack,
  errorMessage,
} from '../../lib/runtime.js';
import { parseVoiceCommand } from '../../lib/voice-commands.js';
import { careGlance } from '../../lib/hud.js';
import { scoreFabricImpact } from '../../lib/impact.js';
import { readAttr } from '../../lib/event-attr.js';

export default {
  data: {
    phase: 'ready',
    status: 'Photograph the care label close up.',
    hint: 'Telephoto close-up. Retake if the print is blurry.',
    sampleMode: false,
    sampleId: '',
    garmentReady: false,
    headline: '',
    fibresLine: '',
    actionLine: '',
    stainLine: '',
    checkLine: '',
    wrinklesLine: '',
    speechSummary: '',
    listening: false,
    lastError: '',
    busy: false,
    focusIndex: 0,
  },

  onLoad() {
    this.opId = 0;
    this.camera = createCamera();
    this.session = null;
    this.labelDataUrl = '';
    this.garmentDataUrl = '';
    this.parsed = null;
    this.recognition = null;
  },

  onUnload() {
    this.opId += 1;
    stopRecognizer(this.recognition);
    this.recognition = null;
    if (this.session && typeof this.session.destroy === 'function') {
      try { this.session.destroy(); } catch (_error) {}
    }
    this.session = null;
    this.labelDataUrl = '';
    this.garmentDataUrl = '';
  },

  onVoiceWakeup() {
    this.startListen();
  },

  goBack() {
    navigateBack();
  },

  actionCount() {
    if (this.data.phase === 'ready' || this.data.phase === 'capturing') return 4;
    if (this.data.phase === 'review') return 3;
    if (this.data.phase === 'result') return 3;
    return 1;
  },

  moveFocus(delta) {
    const count = this.actionCount();
    const next = (this.data.focusIndex + delta + count) % count;
    this.setData({ focusIndex: next });
  },

  runFocusedAction() {
    const index = this.data.focusIndex;
    if (this.data.phase === 'ready' || this.data.phase === 'capturing') {
      if (index === 0) this.captureLabel();
      else if (index === 1) this.useSample({ currentTarget: { dataset: { id: 'vince-cashmere' } } });
      else if (index === 2) this.useSample({ currentTarget: { dataset: { id: 'levis-501' } } });
      else this.goBack();
      return;
    }
    if (this.data.phase === 'review') {
      if (index === 0) this.scanAgain();
      else if (index === 1) this.captureGarment();
      else this.analyze();
      return;
    }
    if (this.data.phase === 'result') {
      if (index === 0) this.scanAgain();
      else if (index === 1) this.captureGarment();
      else this.goBack();
    }
  },

  onKeyUp(event) {
    const code = event && event.code;
    if (code === 'Backspace') {
      if (this.data.phase === 'ready' || this.data.phase === 'result') {
        this.goBack();
      } else {
        this.scanAgain();
      }
      if (event.preventDefault) event.preventDefault();
      return;
    }
    if (code === 'ArrowUp') {
      this.moveFocus(-1);
      if (event.preventDefault) event.preventDefault();
      return;
    }
    if (code === 'ArrowDown') {
      this.moveFocus(1);
      if (event.preventDefault) event.preventDefault();
      return;
    }
    if (code === 'Enter' || code === 'GlobalHook') {
      this.runFocusedAction();
    }
  },

  nextOp() {
    this.opId += 1;
    return this.opId;
  },

  stillCurrent(opId) {
    return this.opId === opId;
  },

  setError(message) {
    this.setData({
      lastError: message,
      busy: false,
      status: message,
    });
  },

  speakLine(text) {
    const spoken = speak(text);
    if (!spoken) {
      this.setData({ hint: 'Spoken reply unavailable on this host. The card text is still shown.' });
    }
  },

  async captureLabel() {
    const opId = this.nextOp();
    this.setData({ busy: true, lastError: '', phase: 'capturing', status: 'Capturing telephoto close-up…', sampleMode: false });
    try {
      const photo = await takeTelephotoPhoto(this.camera);
      if (!this.stillCurrent(opId)) return;
      this.labelDataUrl = await photoToDataUrl(photo);
      if (!this.stillCurrent(opId)) return;
      this.setData({
        busy: false,
        phase: 'review',
        status: 'Retake if blurry.',
        hint: 'If the print is sharp, read the label. You can add a stain photo.',
        focusIndex: 2,
      });
      this.speakLine('Retake if blurry. Otherwise continue.');
    } catch (error) {
      if (!this.stillCurrent(opId)) return;
      this.setData({ phase: 'ready' });
      this.setError(errorMessage(error));
    }
  },

  async captureGarment() {
    const opId = this.nextOp();
    this.setData({ busy: true, lastError: '', status: 'Capturing stain photo…' });
    try {
      const photo = await takeTelephotoPhoto(this.camera);
      if (!this.stillCurrent(opId)) return;
      this.garmentDataUrl = await photoToDataUrl(photo);
      if (!this.stillCurrent(opId)) return;
      this.setData({
        busy: false,
        garmentReady: true,
        status: 'Stain photo added.',
        hint: 'Reading the label with the stain photo.',
      });
      if (this.data.phase === 'result' || this.data.phase === 'review') {
        await this.analyze();
      }
    } catch (error) {
      if (!this.stillCurrent(opId)) return;
      this.setError(errorMessage(error));
    }
  },

  useSample(event) {
    const sampleId = readAttr(event, 'id') || 'vince-cashmere';
    this.labelDataUrl = '';
    this.garmentDataUrl = '';
    this.setData({
      sampleMode: true,
      sampleId,
      phase: 'review',
      garmentReady: false,
      lastError: '',
      status: 'Retake if blurry.',
      hint: 'Studio fixture for Preview.',
      focusIndex: 2,
    });
  },

  async analyze() {
    const opId = this.nextOp();
    this.setData({ busy: true, phase: 'analyzing', lastError: '', status: 'Reading the label…' });
    try {
      const result = await analyzeCarePhotos({
        mode: 'care',
        labelDataUrl: this.labelDataUrl,
        garmentDataUrl: this.garmentDataUrl,
        sampleId: this.data.sampleMode ? this.data.sampleId : '',
        session: this.session,
      });
      if (!this.stillCurrent(opId)) return;
      if (result.session) this.session = result.session;
      this.parsed = result.parsed;
      this.showRead(result.parsed, result.sample);
    } catch (error) {
      if (!this.stillCurrent(opId)) return;
      this.setData({ phase: 'review' });
      this.setError(errorMessage(error));
    }
  },

  showRead(parsed, sample) {
    const glance = careGlance(parsed);
    const impact = scoreFabricImpact(parsed);
    this.setData({
      busy: false,
      phase: 'result',
      sampleMode: Boolean(sample),
      headline: glance.headline,
      fibresLine: `Fibres: ${impact.decodedFibres || parsed.fibres || 'check manually'}`,
      actionLine: glance.actionLine,
      stainLine: glance.stainLine,
      checkLine: glance.checkLine,
      wrinklesLine: impact.wrinklesEasily ? 'Wrinkles easily' : '',
      speechSummary: parsed.speechSummary,
      status: glance.headline,
      hint: '',
      focusIndex: 0,
    });
    this.speakLine(parsed.speechSummary);
  },

  scanAgain() {
    this.nextOp();
    this.labelDataUrl = '';
    this.garmentDataUrl = '';
    this.parsed = null;
    this.setData({
      phase: 'ready',
      sampleMode: false,
      sampleId: '',
      garmentReady: false,
      headline: '',
      fibresLine: '',
      actionLine: '',
      stainLine: '',
      checkLine: '',
      wrinklesLine: '',
      busy: false,
      lastError: '',
      status: 'Photograph the care label close up.',
      hint: 'Telephoto close-up. Retake if the print is blurry.',
      focusIndex: 0,
    });
  },

  startListen() {
    stopRecognizer(this.recognition);
    const recognition = createRecognizer({
      onStart: () => this.setData({ listening: true, lastError: '' }),
      onResult: (transcript) => this.handleTranscript(transcript),
      onError: (message) => this.setData({ listening: false, lastError: message }),
      onEnd: () => this.setData({ listening: false }),
    });
    if (!recognition) {
      this.setData({ lastError: 'Speech recognition is unavailable.' });
      return;
    }
    this.recognition = recognition;
    try {
      recognition.start();
    } catch (error) {
      this.setData({ lastError: String(error), listening: false });
    }
  },

  handleTranscript(transcript) {
    const command = parseVoiceCommand(transcript);
    if (command.type === 'cancel') {
      this.goBack();
      return;
    }
    if (command.type === 'retake') {
      this.scanAgain();
      return;
    }
    if (command.type === 'stain' && (this.data.phase === 'review' || this.data.phase === 'result')) {
      this.captureGarment();
      return;
    }
    if (this.data.phase === 'ready') {
      this.captureLabel();
    }
  },
};
</script>

<page>
  <view class="hud">
    <text class="kicker">CARE</text>
    <text class="title">{{phase === 'result' ? headline : 'Laundry basket'}}</text>
    <text class="subtitle" ink:if="{{phase !== 'result' && phase !== 'review'}}">{{status}}</text>
    <text class="sample-banner" ink:if="{{sampleMode}}">SAMPLE — not a live photo</text>

    <view class="notice" ink:if="{{lastError}}">
      <text class="notice-label">CHECK</text>
      <text class="notice-text">{{lastError}}</text>
    </view>

    <view class="card">
      <view ink:if="{{phase === 'ready' || phase === 'capturing'}}">
        <text class="body">Telephoto close-up of the care label.</text>
        <button class="{{focusIndex === 0 ? 'btn btn-primary' : 'btn'}}" bindtap="captureLabel">Scan care label</button>
        <button class="{{focusIndex === 1 ? 'btn btn-primary' : 'btn btn-quiet'}}" bindtap="useSample" data-id="vince-cashmere">Sample: cashmere sweater</button>
        <button class="{{focusIndex === 2 ? 'btn btn-primary' : 'btn btn-quiet'}}" bindtap="useSample" data-id="levis-501">Sample: cotton jeans</button>
        <button class="{{focusIndex === 3 ? 'btn btn-primary' : 'btn btn-quiet'}}" bindtap="goBack">Back</button>
      </view>

      <view ink:if="{{phase === 'review'}}">
        <text class="verdict">Retake if blurry</text>
        <text class="body">Keep the shot only if the printed care text is sharp.</text>
        <button class="{{focusIndex === 0 ? 'btn btn-primary' : 'btn'}}" bindtap="scanAgain">Scan again</button>
        <button class="{{focusIndex === 1 ? 'btn btn-primary' : 'btn btn-quiet'}}" bindtap="captureGarment">Add stain photo</button>
        <button class="{{focusIndex === 2 ? 'btn btn-primary' : 'btn'}}" bindtap="analyze">Read label</button>
      </view>

      <view ink:if="{{phase === 'analyzing'}}">
        <text class="body">Reading printed text first, then symbols.</text>
      </view>

      <view ink:if="{{phase === 'result'}}">
        <text class="step">{{fibresLine}}</text>
        <text class="step">{{actionLine}}</text>
        <text class="step" ink:if="{{stainLine}}">{{stainLine}}</text>
        <text class="step" ink:if="{{checkLine}}">{{checkLine}}</text>
        <text class="step" ink:if="{{wrinklesLine}}">{{wrinklesLine}}</text>
        <view class="action-row">
          <button class="{{focusIndex === 0 ? 'btn btn-compact btn-primary' : 'btn btn-compact'}}" bindtap="scanAgain">Scan again</button>
          <button class="{{focusIndex === 1 ? 'btn btn-compact btn-primary' : 'btn btn-compact'}}" bindtap="captureGarment">Add stain photo</button>
          <button class="{{focusIndex === 2 ? 'btn btn-compact btn-primary' : 'btn btn-compact'}}" bindtap="goBack">Back</button>
        </view>
      </view>
    </view>
  </view>
</page>
