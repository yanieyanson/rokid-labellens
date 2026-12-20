<script def>
{
  "navigationBarTitleText": "CARE",
  "description": "Read a care label, confirm, and save."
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
import { saveCard, renameCard } from '../../lib/wardrobe.js';
import { parseVoiceCommand } from '../../lib/voice-commands.js';
import { FIXTURES } from '../../simulator/fixtures.js';
import { readAttr } from '../../lib/event-attr.js';

export default {
  data: {
    phase: 'ready',
    status: 'Photograph the care label close up.',
    hint: 'Telephoto close-up. Retake if the print is blurry.',
    sampleMode: false,
    sampleId: '',
    fixtures: FIXTURES,
    labelReady: false,
    garmentReady: false,
    garmentName: '',
    fibres: '',
    symbolsText: '',
    uncertainText: '',
    washSteps: [],
    stainTip: '',
    dryCleanVerdict: '',
    speechSummary: '',
    savedId: '',
    listening: false,
    lastError: '',
    busy: false,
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

  onKeyUp(event) {
    const code = event && event.code;
    if (code === 'Backspace') {
      if (this.data.phase === 'ready' || this.data.phase === 'saved') {
        this.goBack();
      } else {
        this.retake();
      }
      if (event.preventDefault) event.preventDefault();
      return;
    }
    if (code === 'Enter' || code === 'GlobalHook') {
      if (this.data.phase === 'ready') this.captureLabel();
      else if (this.data.phase === 'review') this.analyze();
      else if (this.data.phase === 'confirm') this.confirmSave();
      else if (this.data.phase === 'saved') this.goBack();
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
        labelReady: true,
        status: 'Retake if blurry.',
        hint: 'If the print is sharp, continue. You can add a garment or stain photo.',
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
    this.setData({ busy: true, lastError: '', status: 'Capturing garment or stain photo…' });
    try {
      const photo = await takeTelephotoPhoto(this.camera);
      if (!this.stillCurrent(opId)) return;
      this.garmentDataUrl = await photoToDataUrl(photo);
      if (!this.stillCurrent(opId)) return;
      this.setData({
        busy: false,
        garmentReady: true,
        status: 'Garment photo added.',
        hint: 'Analyze when both shots look sharp.',
      });
    } catch (error) {
      if (!this.stillCurrent(opId)) return;
      this.setError(errorMessage(error));
    }
  },

  useSample(event) {
    const sampleId = readAttr(event, 'id') || 'cream-knit';
    this.labelDataUrl = '';
    this.garmentDataUrl = '';
    this.setData({
      sampleMode: true,
      sampleId,
      phase: 'review',
      labelReady: true,
      garmentReady: sampleId === 'cream-knit',
      lastError: '',
      status: 'SAMPLE — not a live photo.',
      hint: 'Studio fixture for Preview. Confirm only after you review the read.',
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
    this.setData({
      busy: false,
      phase: 'confirm',
      sampleMode: Boolean(sample),
      garmentName: parsed.garmentName,
      fibres: parsed.fibres,
      symbolsText: (parsed.symbols || []).join(' · ') || 'None read',
      uncertainText: (parsed.uncertainSymbols || []).join(' · '),
      washSteps: parsed.washSteps || [],
      stainTip: parsed.stainTip,
      dryCleanVerdict: parsed.dryCleanVerdict,
      speechSummary: parsed.speechSummary,
      status: parsed.ok ? 'Confirm this read before saving.' : 'Read is uncertain. Retake or confirm only if it looks right.',
      hint: sample ? 'SAMPLE — not a live photo.' : 'Nothing is saved until you confirm.',
    });
    this.speakLine(parsed.speechSummary);
  },

  retake() {
    this.nextOp();
    this.labelDataUrl = '';
    this.garmentDataUrl = '';
    this.parsed = null;
    this.setData({
      phase: 'ready',
      sampleMode: false,
      sampleId: '',
      labelReady: false,
      garmentReady: false,
      busy: false,
      lastError: '',
      status: 'Photograph the care label close up.',
      hint: 'Telephoto close-up. Retake if the print is blurry.',
    });
  },

  confirmSave() {
    if (!this.parsed) {
      this.setError('No read to save.');
      return;
    }
    const card = saveCard({
      name: this.parsed.garmentName,
      fibres: this.parsed.fibres,
      symbols: this.parsed.symbols,
      washSteps: this.parsed.washSteps,
      stainTip: this.parsed.stainTip,
      dryCleanVerdict: this.parsed.dryCleanVerdict,
    });
    this.setData({
      phase: 'saved',
      savedId: card.id,
      status: `Saved as ${card.name}.`,
      hint: 'Say "call it black wool coat" to rename.',
    });
    this.speakLine(`Saved as ${card.name}.`);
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
      this.retake();
      return;
    }
    if (command.type === 'confirm' && this.data.phase === 'confirm') {
      this.confirmSave();
      return;
    }
    if (command.type === 'rename' && this.data.savedId) {
      const card = renameCard(this.data.savedId, command.name);
      if (card) {
        this.setData({ garmentName: card.name, status: `Renamed to ${card.name}.` });
        this.speakLine(`Renamed to ${card.name}.`);
      }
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
    <text class="title">Laundry basket</text>
    <text class="subtitle">{{status}}</text>
    <text class="meta" ink:if="{{hint && !sampleMode}}">{{hint}}</text>
    <text class="sample-banner" ink:if="{{sampleMode}}">SAMPLE — not a live photo</text>

    <view class="notice" ink:if="{{lastError}}">
      <text class="notice-label">CHECK</text>
      <text class="notice-text">{{lastError}}</text>
    </view>

    <view class="card">
      <scroll-view class="card-scroll" scroll-y="true">
        <view ink:if="{{phase === 'ready' || phase === 'capturing'}}">
          <text class="body">1-shot default: telephoto close-up of the care label.</text>
          <button class="btn btn-primary" bindtap="captureLabel">Scan care label</button>
          <text class="meta">Studio Preview can use a labelled sample:</text>
          <button class="btn btn-quiet" bindtap="useSample" data-id="cream-knit">Sample: cream knit sweater</button>
          <button class="btn btn-quiet" bindtap="useSample" data-id="wool-coat">Sample: black wool coat</button>
          <button class="btn btn-quiet" bindtap="useSample" data-id="unclear-label">Sample: unclear label</button>
        </view>

        <view ink:if="{{phase === 'review'}}">
          <text class="verdict">Retake if blurry</text>
          <text class="body">Keep the shot only if the printed care text is sharp.</text>
          <button class="btn" bindtap="retake">Retake</button>
          <button class="btn btn-quiet" bindtap="captureGarment">Add garment / stain photo</button>
          <text class="meta" ink:if="{{garmentReady}}">Garment photo added.</text>
          <button class="btn btn-primary" bindtap="analyze">Read label</button>
        </view>

        <view ink:if="{{phase === 'analyzing'}}">
          <text class="body">Reading printed text first, then symbols.</text>
        </view>

        <view ink:if="{{phase === 'confirm' || phase === 'saved'}}">
          <text class="verdict">{{garmentName}}</text>
          <text class="step">Fibres: {{fibres}}</text>
          <text class="step">Symbols: {{symbolsText}}</text>
          <text class="step" ink:if="{{uncertainText}}">Uncertain: {{uncertainText}}</text>
          <text class="step" ink:for="{{washSteps}}">{{item}}</text>
          <text class="step">Stain: {{stainTip}}</text>
          <text class="step">{{dryCleanVerdict}}</text>
        </view>

        <view ink:if="{{phase === 'confirm'}}">
          <button class="btn btn-primary" bindtap="confirmSave">Confirm and save</button>
          <button class="btn" bindtap="retake">Retake</button>
        </view>

        <view ink:if="{{phase === 'saved'}}">
          <text class="body">Saved on this device. Say call it, then a name, to rename.</text>
          <button class="btn" bindtap="goBack">Back home</button>
        </view>

        <button class="btn btn-quiet" bindtap="startListen">{{listening ? 'Listening' : 'Listen'}}</button>
        <button class="btn btn-quiet" bindtap="goBack">Back</button>
      </scroll-view>
    </view>
  </view>
</page>
