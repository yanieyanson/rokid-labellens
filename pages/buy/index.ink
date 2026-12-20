<script def>
{
  "navigationBarTitleText": "TO BUY",
  "description": "Read a hang tag and return Buy or Think twice."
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
import { evaluateBuy } from '../../lib/rubric.js';
import { parseVoiceCommand } from '../../lib/voice-commands.js';
import { readAttr } from '../../lib/event-attr.js';

export default {
  data: {
    phase: 'ready',
    status: 'Photograph the hang tag or care label.',
    hint: '1-shot telephoto close-up. Optional garment photo after that.',
    sampleMode: false,
    sampleId: '',
    garmentReady: false,
    garmentName: '',
    fibres: '',
    verdict: '',
    reason: '',
    speechSummary: '',
    factorLine: '',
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
  },

  onVoiceWakeup() {
    this.startListen();
  },

  goBack() {
    navigateBack();
  },

  nextOp() {
    this.opId += 1;
    return this.opId;
  },

  stillCurrent(opId) {
    return this.opId === opId;
  },

  setError(message) {
    this.setData({ lastError: message, busy: false, status: message });
  },

  speakLine(text) {
    const spoken = speak(text);
    if (!spoken) {
      this.setData({ hint: 'Spoken reply unavailable on this host. The verdict text is still shown.' });
    }
  },

  onKeyUp(event) {
    const code = event && event.code;
    if (code === 'Backspace') {
      if (this.data.phase === 'ready' || this.data.phase === 'result') this.goBack();
      else this.retake();
      if (event.preventDefault) event.preventDefault();
      return;
    }
    if (code === 'Enter' || code === 'GlobalHook') {
      if (this.data.phase === 'ready') this.captureLabel();
      else if (this.data.phase === 'review') this.analyze();
      else if (this.data.phase === 'result') this.retake();
    }
  },

  async captureLabel() {
    const opId = this.nextOp();
    this.setData({ busy: true, lastError: '', phase: 'capturing', status: 'Capturing hang tag close-up…', sampleMode: false });
    try {
      const photo = await takeTelephotoPhoto(this.camera);
      if (!this.stillCurrent(opId)) return;
      this.labelDataUrl = await photoToDataUrl(photo);
      if (!this.stillCurrent(opId)) return;
      this.setData({
        busy: false,
        phase: 'review',
        status: 'Retake if blurry.',
        hint: 'Add a garment photo if colour or fabric is hard to judge from the tag.',
      });
      this.speakLine('Retake if blurry. Otherwise read the tag.');
    } catch (error) {
      if (!this.stillCurrent(opId)) return;
      this.setData({ phase: 'ready' });
      this.setError(errorMessage(error));
    }
  },

  async captureGarment() {
    const opId = this.nextOp();
    this.setData({ busy: true, lastError: '', status: 'Capturing garment photo…' });
    try {
      const photo = await takeTelephotoPhoto(this.camera);
      if (!this.stillCurrent(opId)) return;
      this.garmentDataUrl = await photoToDataUrl(photo);
      if (!this.stillCurrent(opId)) return;
      this.setData({ busy: false, garmentReady: true, status: 'Garment photo added.' });
    } catch (error) {
      if (!this.stillCurrent(opId)) return;
      this.setError(errorMessage(error));
    }
  },

  useSample(event) {
    const sampleId = readAttr(event, 'id') || 'silk-blouse';
    this.labelDataUrl = '';
    this.garmentDataUrl = '';
    this.setData({
      sampleMode: true,
      sampleId,
      phase: 'review',
      lastError: '',
      status: 'SAMPLE — not a live photo.',
      hint: 'Studio fixture for Preview.',
    });
  },

  async analyze() {
    const opId = this.nextOp();
    this.setData({ busy: true, phase: 'analyzing', lastError: '', status: 'Reading the tag…' });
    try {
      const result = await analyzeCarePhotos({
        mode: 'buy',
        labelDataUrl: this.labelDataUrl,
        garmentDataUrl: this.garmentDataUrl,
        sampleId: this.data.sampleMode ? this.data.sampleId : '',
        session: this.session,
      });
      if (!this.stillCurrent(opId)) return;
      if (result.session) this.session = result.session;
      this.parsed = result.parsed;
      const rubric = evaluateBuy({
        garmentName: result.parsed.garmentName,
        fibres: result.parsed.fibres,
        symbols: result.parsed.symbols,
        washSteps: result.parsed.washSteps,
        stainTip: result.parsed.stainTip,
        dryCleanVerdict: result.parsed.dryCleanVerdict,
        colour: (result.parsed.garmentName || '') + ' ' + (result.raw || ''),
      });
      const factorLine = [
        rubric.factors.maintenanceBurden.hit ? 'Maintenance: high' : 'Maintenance: ordinary',
        rubric.factors.fabricFragility.hit ? 'Fabric: fragile' : 'Fabric: durable',
        rubric.factors.stainRisk.hit ? 'Stain risk: high' : 'Stain risk: ordinary',
      ].join(' · ');
      this.setData({
        busy: false,
        phase: 'result',
        sampleMode: Boolean(result.sample),
        garmentName: result.parsed.garmentName,
        fibres: result.parsed.fibres,
        verdict: rubric.verdict,
        reason: rubric.reason,
        speechSummary: rubric.speechSummary,
        factorLine,
        status: rubric.verdict,
        hint: rubric.reason,
      });
      this.speakLine(rubric.speechSummary);
    } catch (error) {
      if (!this.stillCurrent(opId)) return;
      this.setData({ phase: 'review' });
      this.setError(errorMessage(error));
    }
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
      garmentReady: false,
      verdict: '',
      reason: '',
      busy: false,
      lastError: '',
      status: 'Photograph the hang tag or care label.',
      hint: '1-shot telephoto close-up. Optional garment photo after that.',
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
      this.retake();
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
    <text class="kicker">TO BUY</text>
    <text class="title">After try-on</text>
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
          <text class="body">Score maintenance, fabric fragility, and stain risk.</text>
          <button class="btn btn-primary" bindtap="captureLabel">Scan hang tag</button>
          <button class="btn btn-quiet" bindtap="useSample" data-id="silk-blouse">Sample: ivory silk blouse</button>
          <button class="btn btn-quiet" bindtap="useSample" data-id="poly-shirt">Sample: grey polyester shirt</button>
          <button class="btn btn-quiet" bindtap="useSample" data-id="viscose-dress">Sample: viscose dress</button>
        </view>

        <view ink:if="{{phase === 'review'}}">
          <text class="verdict">Retake if blurry</text>
          <button class="btn" bindtap="retake">Retake</button>
          <button class="btn btn-quiet" bindtap="captureGarment">Add garment photo</button>
          <text class="meta" ink:if="{{garmentReady}}">Garment photo added.</text>
          <button class="btn btn-primary" bindtap="analyze">Read tag</button>
        </view>

        <view ink:if="{{phase === 'analyzing'}}">
          <text class="body">Checking care burden, fabric, and stain risk.</text>
        </view>

        <view ink:if="{{phase === 'result'}}">
          <text class="verdict">{{verdict}}</text>
          <text class="body">{{reason}}</text>
          <text class="step">{{garmentName}}</text>
          <text class="step">{{fibres}}</text>
          <text class="meta">{{factorLine}}</text>
          <button class="btn" bindtap="retake">Scan another</button>
        </view>

        <button class="btn btn-quiet" bindtap="startListen">{{listening ? 'Listening' : 'Listen'}}</button>
        <button class="btn btn-quiet" bindtap="goBack">Back</button>
      </scroll-view>
    </view>
  </view>
</page>
