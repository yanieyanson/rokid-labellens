<script def>
{
  "navigationBarTitleText": "LabelLens",
  "description": "Choose CARE, TO BUY, or SAVED."
}
</script>

<script setup>
import { navigateTo, speak, createRecognizer, stopRecognizer } from '../../lib/runtime.js';
import { parseVoiceCommand } from '../../lib/voice-commands.js';

const MODES = [
  { id: 'care', label: 'CARE', hint: 'Laundry basket: wash, stain, dry clean' },
  { id: 'buy', label: 'TO BUY', hint: 'After try-on: Buy or Think twice' },
  { id: 'saved', label: 'SAVED', hint: 'Wardrobe cards and voice recall' },
];

export default {
  data: {
    modes: MODES,
    focusIndex: 0,
    status: 'Say CARE, TO BUY, or SAVED.',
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

  focusedClass(index) {
    return this.data.focusIndex === index ? 'btn btn-primary' : 'btn';
  },

  openMode(mode) {
    if (mode === 'care') {
      navigateTo('/pages/care/index');
      return;
    }
    if (mode === 'buy') {
      navigateTo('/pages/buy/index');
      return;
    }
    navigateTo('/pages/wardrobe/index');
  },

  openCare() {
    this.openMode('care');
  },

  openBuy() {
    this.openMode('buy');
  },

  openSaved() {
    this.openMode('saved');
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
      speak(command.mode === 'buy' ? 'Opening to buy.' : command.mode === 'saved' ? 'Opening saved wardrobe.' : 'Opening care.');
      this.openMode(command.mode);
      return;
    }
    if (command.type === 'recall') {
      navigateTo('/pages/wardrobe/index?listen=1');
      return;
    }
    this.setData({ status: 'Say CARE, TO BUY, or SAVED.' });
    speak('Say care, to buy, or saved.');
  },
};
</script>

<page>
  <view class="hud">
    <text class="kicker">LABELLENS</text>
    <text class="title">What do you need?</text>
    <text class="subtitle">{{status}}</text>

    <view class="notice" ink:if="{{lastError}}">
      <text class="notice-label">CHECK</text>
      <text class="notice-text">{{lastError}}</text>
    </view>

    <view class="card">
      <scroll-view class="card-scroll" scroll-y="true">
        <button class="{{focusIndex === 0 ? 'btn btn-primary' : 'btn'}}" bindtap="openCare">CARE</button>
        <text class="meta">Laundry basket. Wash, stain, dry cleaner.</text>
        <button class="{{focusIndex === 1 ? 'btn btn-primary' : 'btn'}}" bindtap="openBuy">TO BUY</button>
        <text class="meta">After try-on. Buy or Think twice.</text>
        <button class="{{focusIndex === 2 ? 'btn btn-primary' : 'btn'}}" bindtap="openSaved">SAVED</button>
        <text class="meta">Wardrobe cards. Ask how to wash a saved piece.</text>
        <button class="btn btn-quiet" bindtap="startListen">{{listening ? 'Listening' : 'Listen'}}</button>
      </scroll-view>
    </view>
  </view>
</page>

<style>
.hud {
  width: 100%;
}
</style>
