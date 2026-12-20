<script def>
{
  "navigationBarTitleText": "LabelLens",
  "description": "Choose CARE or TO BUY."
}
</script>

<script setup>
import { navigateTo, speak, createRecognizer, stopRecognizer } from '../../lib/runtime.js';
import { parseVoiceCommand } from '../../lib/voice-commands.js';

const MODES = [
  { id: 'care', label: 'CARE' },
  { id: 'buy', label: 'TO BUY' },
];

export default {
  data: {
    modes: MODES,
    focusIndex: 0,
    status: 'Say CARE or TO BUY',
    listening: false,
    lastError: '',
  },

  onLoad() {
    this.recognition = null;
  },

  onShow() {
    this.setData({ lastError: '' });
  },

  onUnload() {
    stopRecognizer(this.recognition);
    this.recognition = null;
  },

  onVoiceWakeup() {
    this.startListen();
  },

  openMode(mode) {
    if (mode === 'buy') {
      navigateTo('/pages/buy/index');
      return;
    }
    navigateTo('/pages/care/index');
  },

  openCare() {
    this.openMode('care');
  },

  openBuy() {
    this.openMode('buy');
  },

  confirmFocused() {
    const mode = MODES[this.data.focusIndex] || MODES[0];
    this.openMode(mode.id);
  },

  moveFocus(delta) {
    const next = (this.data.focusIndex + delta + MODES.length) % MODES.length;
    this.setData({ focusIndex: next });
  },

  onKeyUp(event) {
    const code = event && event.code;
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
      this.confirmFocused();
    }
  },

  startListen() {
    stopRecognizer(this.recognition);
    const recognition = createRecognizer({
      onStart: () => this.setData({ listening: true, status: 'Listening…', lastError: '' }),
      onResult: (transcript) => this.handleTranscript(transcript),
      onError: (message) => this.setData({ listening: false, lastError: message, status: 'Voice failed. Use temple controls or retry.' }),
      onEnd: () => this.setData({ listening: false }),
    });
    if (!recognition) {
      this.setData({ lastError: 'Speech recognition is unavailable. Use the buttons.' });
      return;
    }
    this.recognition = recognition;
    try {
      recognition.start();
    } catch (error) {
      this.setData({ lastError: String(error && error.message ? error.message : error), listening: false, status: 'Voice failed. Use the buttons.' });
    }
  },

  handleTranscript(transcript) {
    const command = parseVoiceCommand(transcript);
    this.setData({ status: transcript || 'No speech heard.' });
    if (command.type === 'mode') {
      speak(command.mode === 'buy' ? 'Opening to buy.' : 'Opening care.');
      this.openMode(command.mode);
      return;
    }
    this.setData({ status: 'Say CARE or TO BUY' });
    speak('Say care or to buy.');
  },
};
</script>

<page>
  <view class="hud">
    <text class="kicker">LABELLENS</text>
    <text class="title">What do you need?</text>

    <view class="notice" ink:if="{{lastError}}">
      <text class="notice-label">CHECK</text>
      <text class="notice-text">{{lastError}}</text>
    </view>

    <view class="home-actions">
      <button class="{{focusIndex === 0 ? 'btn btn-home btn-primary' : 'btn btn-home'}}" bindtap="openCare">CARE</button>
      <text class="body">Wash steps, stain advice, dry-clean verdict.</text>
      <button class="{{focusIndex === 1 ? 'btn btn-home btn-primary' : 'btn btn-home'}}" bindtap="openBuy">TO BUY</button>
      <text class="body">Hang tag read. BUY or THINK TWICE.</text>
    </view>

    <view class="home-foot">
      <text class="subtitle">{{status}}</text>
      <text class="meta">Temple: up / down, then confirm.</text>
      <button class="btn btn-quiet" bindtap="startListen">{{listening ? 'Listening' : 'Listen'}}</button>
    </view>
  </view>
</page>

<style>
.hud {
  width: 100%;
}
</style>
