<script def>
{
  "navigationBarTitleText": "TO BUY",
  "description": "Read a hang tag and return BUY or THINK TWICE."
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
import { buyHeadline, shortBuyReason, checkManuallyLine } from '../../lib/hud.js';
import { parseVoiceCommand } from '../../lib/voice-commands.js';
import { readAttr } from '../../lib/event-attr.js';

export default {
  data: {
    phase: 'ready',
    status: 'Photograph the hang tag or care label.',
    hint: '1-shot telephoto close-up.',
    sampleMode: false,
    sampleId: '',
    garmentReady: false,
    fibresLine: '',
    verdict: '',
    reason: '',
    checkLine: '',
    grade: '',
    gradeMeta: '',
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

  actionCount() {
    if (this.data.phase === 'ready' || this.data.phase === 'capturing') return 5;
    if (this.data.phase === 'review') return 2;
    if (this.data.phase === 'result') return 2;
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
      else if (index === 1) this.useSample({ currentTarget: { dataset: { id: 'levis-501' } } });
      else if (index === 2) this.useSample({ currentTarget: { dataset: { id: 'zara-pl-top' } } });
      else if (index === 3) this.useSample({ currentTarget: { dataset: { id: 'gallery-suede' } } });
      else this.goBack();
      return;
    }
    if (this.data.phase === 'review') {
      if (index === 0) this.scanAgain();
      else this.analyze();
      return;
    }
    if (this.data.phase === 'result') {
      if (index === 0) this.scanAgain();
      else this.goBack();
    }
  },

  onKeyUp(event) {
    const code = event && event.code;
    if (code === 'Backspace') {
      if (this.data.phase === 'ready' || this.data.phase === 'result') this.goBack();
      else this.scanAgain();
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
        hint: 'Read the tag when the print is sharp.',
        focusIndex: 1,
      });
      this.speakLine('Retake if blurry. Otherwise read the tag.');
    } catch (error) {
      if (!this.stillCurrent(opId)) return;
      this.setData({ phase: 'ready' });
      this.setError(errorMessage(error));
    }
  },

  useSample(event) {
    const sampleId = readAttr(event, 'id') || 'levis-501';
    this.labelDataUrl = '';
    this.garmentDataUrl = '';
    this.setData({
      sampleMode: true,
      sampleId,
      phase: 'review',
      lastError: '',
      status: 'Retake if blurry.',
      hint: 'Studio fixture for Preview.',
      focusIndex: 1,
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
      if (result.parsed.needsCareFlip) {
        this.setData({
          busy: false,
          phase: 'result',
          sampleMode: Boolean(result.sample),
          fibresLine: `Fibres: ${result.parsed.fibres || 'check manually'}`,
          verdict: 'FLIP THE TAG',
          reason: 'Scan the back for care instructions.',
          checkLine: '',
          grade: '',
          gradeMeta: '',
          wrinklesLine: '',
          speechSummary: result.parsed.speechSummary,
          status: 'FLIP THE TAG',
          hint: '',
          focusIndex: 0,
        });
        this.speakLine(result.parsed.speechSummary);
        return;
      }
      const rubric = evaluateBuy({
        garmentName: result.parsed.garmentName,
        fibres: result.parsed.fibres,
        symbols: result.parsed.symbols,
        washSteps: result.parsed.washSteps,
        stainTip: result.parsed.stainTip,
        dryCleanVerdict: result.parsed.dryCleanVerdict,
        colour: result.parsed.colour || '',
        uncertainSymbols: result.parsed.uncertainSymbols,
      });
      this.setData({
        busy: false,
        phase: 'result',
        sampleMode: Boolean(result.sample),
        fibresLine: `Fibres: ${rubric.impact.decodedFibres || result.parsed.fibres || 'check manually'}`,
        verdict: buyHeadline(rubric.verdict),
        reason: shortBuyReason(rubric.reason),
        checkLine: checkManuallyLine(result.parsed.uncertainSymbols),
        grade: rubric.impact.grade,
        gradeMeta: `${rubric.impact.label} · ${rubric.impact.careLine}`,
        wrinklesLine: rubric.wrinklesEasily ? 'Wrinkles easily' : '',
        speechSummary: rubric.speechSummary,
        status: buyHeadline(rubric.verdict),
        hint: '',
        focusIndex: 0,
      });
      this.speakLine(rubric.speechSummary);
    } catch (error) {
      if (!this.stillCurrent(opId)) return;
      this.setData({ phase: 'review' });
      this.setError(errorMessage(error));
    }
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
      verdict: '',
      reason: '',
      fibresLine: '',
      checkLine: '',
      grade: '',
      gradeMeta: '',
      wrinklesLine: '',
      busy: false,
      lastError: '',
      status: 'Photograph the hang tag or care label.',
      hint: '1-shot telephoto close-up.',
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
    if (this.data.phase === 'ready') {
      this.captureLabel();
    }
  },
};
</script>

<page>
  <view class="hud">
    <text class="kicker">TO BUY</text>
    <text class="title">{{phase === 'result' ? verdict : 'After try-on'}}</text>
    <text class="subtitle" ink:if="{{phase !== 'result' && phase !== 'review'}}">{{status}}</text>
    <text class="sample-banner" ink:if="{{sampleMode}}">SAMPLE — not a live photo</text>

    <view class="notice" ink:if="{{lastError}}">
      <text class="notice-label">CHECK</text>
      <text class="notice-text">{{lastError}}</text>
    </view>

    <view class="card">
      <view ink:if="{{phase === 'ready' || phase === 'capturing'}}">
        <button class="{{focusIndex === 0 ? 'btn btn-primary' : 'btn'}}" bindtap="captureLabel">Scan hang tag</button>
        <button class="{{focusIndex === 1 ? 'btn btn-primary' : 'btn btn-quiet'}}" bindtap="useSample" data-id="levis-501">Sample: cotton jeans</button>
        <button class="{{focusIndex === 2 ? 'btn btn-primary' : 'btn btn-quiet'}}" bindtap="useSample" data-id="zara-pl-top">Sample: polyester top</button>
        <button class="{{focusIndex === 3 ? 'btn btn-primary' : 'btn btn-quiet'}}" bindtap="useSample" data-id="gallery-suede">Sample: suede jacket</button>
        <button class="{{focusIndex === 4 ? 'btn btn-primary' : 'btn btn-quiet'}}" bindtap="goBack">Back</button>
      </view>

      <view ink:if="{{phase === 'review'}}">
        <text class="verdict">Retake if blurry</text>
        <button class="{{focusIndex === 0 ? 'btn btn-primary' : 'btn'}}" bindtap="scanAgain">Scan again</button>
        <button class="{{focusIndex === 1 ? 'btn btn-primary' : 'btn'}}" bindtap="analyze">Read tag</button>
      </view>

      <view ink:if="{{phase === 'analyzing'}}">
        <text class="body">Checking care burden, fabric, and stain risk.</text>
      </view>

      <view ink:if="{{phase === 'result'}}">
        <view class="grade-row" ink:if="{{grade}}">
          <text class="{{grade === 'A' ? 'grade-pill grade-pill-active' : 'grade-pill'}}">A</text>
          <text class="{{grade === 'B' ? 'grade-pill grade-pill-active' : 'grade-pill'}}">B</text>
          <text class="{{grade === 'C' ? 'grade-pill grade-pill-active' : 'grade-pill'}}">C</text>
          <text class="{{grade === 'D' ? 'grade-pill grade-pill-active' : 'grade-pill'}}">D</text>
          <text class="{{grade === 'E' ? 'grade-pill grade-pill-active' : 'grade-pill'}}">E</text>
          <text class="grade-meta">{{gradeMeta}}</text>
        </view>
        <text class="step">{{fibresLine}}</text>
        <text class="step">{{reason}}</text>
        <text class="step" ink:if="{{checkLine}}">{{checkLine}}</text>
        <view class="action-row">
          <button class="{{focusIndex === 0 ? 'btn btn-compact btn-primary' : 'btn btn-compact'}}" bindtap="scanAgain">Scan again</button>
          <button class="{{focusIndex === 1 ? 'btn btn-compact btn-primary' : 'btn btn-compact'}}" bindtap="goBack">Back</button>
        </view>
      </view>
    </view>
  </view>
</page>
