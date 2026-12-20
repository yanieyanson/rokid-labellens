<script def>
{
  "navigationBarTitleText": "SAVED",
  "description": "Saved wardrobe cards, rename, and voice recall."
}
</script>

<script setup>
import {
  speak,
  createRecognizer,
  stopRecognizer,
  navigateBack,
} from '../../lib/runtime.js';
import {
  readWardrobe,
  renameCard,
  deleteCard,
  findCardByVoice,
  recallAnswer,
} from '../../lib/wardrobe.js';
import { parseVoiceCommand, extractGarmentQuery } from '../../lib/voice-commands.js';
import { readAttr } from '../../lib/event-attr.js';

export default {
  data: {
    cards: [],
    empty: true,
    selectedId: '',
    selectedName: '',
    selectedFibres: '',
    selectedSteps: [],
    selectedStain: '',
    selectedVerdict: '',
    status: 'Ask how to wash a saved garment.',
    answer: '',
    listening: false,
    lastError: '',
  },

  onLoad(query) {
    this.recognition = null;
    this.refresh();
    if (query && query.listen) {
      this.startListen();
    }
  },

  onShow() {
    this.refresh();
  },

  onUnload() {
    stopRecognizer(this.recognition);
    this.recognition = null;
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
      this.goBack();
      if (event.preventDefault) event.preventDefault();
      return;
    }
  },

  refresh() {
    const cards = readWardrobe();
    this.setData({
      cards,
      empty: cards.length === 0,
      status: cards.length ? 'Open a card, or ask by voice.' : 'No saved cards yet. Confirm a CARE read first.',
    });
  },

  openCard(event) {
    const id = readAttr(event, 'id');
    const card = (this.data.cards || []).find((item) => item.id === id);
    if (!card) return;
    this.showCard(card);
  },

  showCard(card) {
    this.setData({
      selectedId: card.id,
      selectedName: card.name,
      selectedFibres: card.fibres,
      selectedSteps: card.washSteps || [],
      selectedStain: card.stainTip,
      selectedVerdict: card.dryCleanVerdict,
      answer: recallAnswer(card),
      status: card.name,
    });
  },

  renameSelected() {
    this.setData({ status: 'Say: call it, then the new name.' });
    this.startListen();
  },

  removeSelected() {
    if (!this.data.selectedId) return;
    deleteCard(this.data.selectedId);
    this.setData({
      selectedId: '',
      selectedName: '',
      answer: '',
    });
    this.refresh();
  },

  recallFromSpeech(query) {
    const match = findCardByVoice(query);
    if (!match.card) {
      const line = 'I do not have a saved card for that garment.';
      this.setData({ answer: line, status: line, lastError: '' });
      if (!speak(line)) {
        this.setData({ status: 'Spoken reply unavailable on this host. The saved card is still shown.' });
      }
      return;
    }
    this.showCard(match.card);
    const line = recallAnswer(match.card);
    this.setData({ answer: line });
    if (!speak(line)) {
      this.setData({ status: 'Spoken reply unavailable on this host. The saved card is still shown.' });
    }
  },

  startListen() {
    stopRecognizer(this.recognition);
    const recognition = createRecognizer({
      onStart: () => this.setData({ listening: true, lastError: '', status: 'Listening…' }),
      onResult: (transcript) => this.handleTranscript(transcript),
      onError: (message) => this.setData({ listening: false, lastError: message }),
      onEnd: () => this.setData({ listening: false }),
    });
    if (!recognition) {
      this.setData({ lastError: 'Speech recognition is unavailable. Open a card instead.' });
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
    if (command.type === 'rename') {
      const id = this.data.selectedId || ((this.data.cards[0] && this.data.cards[0].id) || '');
      if (!id) {
        this.setData({ lastError: 'Save a card before renaming.' });
        return;
      }
      const card = renameCard(id, command.name);
      this.refresh();
      if (card) {
        this.showCard(card);
        if (!speak(`Now called ${card.name}.`)) {
          this.setData({ status: `Now called ${card.name}.` });
        }
      }
      return;
    }
    const query = command.type === 'recall' ? command.query : extractGarmentQuery(transcript);
    this.recallFromSpeech(query);
  },
};
</script>

<page>
  <view class="hud">
    <text class="kicker">SAVED</text>
    <text class="title">Wardrobe</text>
    <text class="subtitle">{{status}}</text>

    <view class="notice" ink:if="{{lastError}}">
      <text class="notice-label">CHECK</text>
      <text class="notice-text">{{lastError}}</text>
    </view>

    <view class="card">
      <scroll-view class="card-scroll" scroll-y="true">
        <text class="body" ink:if="{{empty}}">No saved cards yet.</text>
        <view ink:for="{{cards}}" ink:key="id">
          <button class="btn" bindtap="openCard" data-id="{{item.id}}">{{item.name}}</button>
        </view>

        <view ink:if="{{selectedId}}">
          <text class="verdict">{{selectedName}}</text>
          <text class="step">{{selectedFibres}}</text>
          <text class="step" ink:for="{{selectedSteps}}">{{item}}</text>
          <text class="step">{{selectedStain}}</text>
          <text class="step">{{selectedVerdict}}</text>
          <button class="btn btn-quiet" bindtap="renameSelected">Rename by voice</button>
          <button class="btn btn-quiet" bindtap="removeSelected">Delete card</button>
        </view>

        <button class="btn btn-primary" bindtap="startListen">{{listening ? 'Listening' : 'Ask by voice'}}</button>
        <button class="btn btn-quiet" bindtap="goBack">Back</button>
      </scroll-view>
    </view>
  </view>
</page>
