import St from 'gi://St';
import Shell from 'gi://Shell';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

const MESSAGES = [
  "You are capable of amazing things ✨",
  "Take it step by step, you've got this 🌸",
  "Keep glowing and growing 💕",
  "Believe in yourself and all that you are 🌷",
  "Small steps every day lead to big results ⭐",
  "Radiate positivity and confidence 💖",
  "Your potential is completely endless 💫"
];

const AuraPill = GObject.registerClass(
class AuraPill extends St.Widget {
  _init() {
    super._init({
      name: 'aura-pill-container',
      reactive: true,
      track_hover: true,
      can_focus: true,
      x_expand: false,
      y_expand: false,
      layout_manager: new Clutter.BinLayout(),
    });

    this.set_style(`
      background-color: rgba(255, 245, 247, 0.98);
      border: 1.5px solid rgba(255, 255, 255, 1);
      border-radius: 20px;
      padding: 6px 14px;
      box-shadow: 0 6px 20px rgba(255, 77, 109, 0.35);
    `);

    const box = new St.BoxLayout({
      vertical: false,
      x_align: Clutter.ActorAlign.CENTER,
      y_align: Clutter.ActorAlign.CENTER,
      style: 'spacing: 8px;'
    });

    const icon = new St.Icon({
      icon_name: 'emblem-favorite-symbolic',
      icon_size: 14,
      style: 'color: #e11d48; margin-right: 2px;'
    });
    box.add_child(icon);

    this._label = new St.Label({
      text: 'Loading...',
      style: `
        color: #881337;
        font-weight: bold;
        font-size: 13px;
      `
    });
    box.add_child(this._label);

    this.add_child(box);

    this._deck = [];
    this._currentText = "";
    this._opacityIndex = 10;

    // Drag and Move Logic
    this._isDragging = false;
    this._offsetX = 0;
    this._offsetY = 0;

    this.connect('button-press-event', (actor, event) => {
      if (event.get_button() === 1) {
        this._isDragging = true;
        const [x, y] = event.get_coords();
        const [actorX, actorY] = this.get_transformed_position();
        this._offsetX = x - actorX;
        this._offsetY = y - actorY;
        return Clutter.EVENT_STOP;
      }
      return Clutter.EVENT_PROPAGATE;
    });

    this.connect('button-release-event', (actor, event) => {
      if (event.get_button() === 1) {
        if (!this._isDragging) {
          this._opacityIndex = (this._opacityIndex % 10) + 1;
          this.set_opacity(Math.floor((this._opacityIndex / 10) * 255));
        }
        this._isDragging = false;
        return Clutter.EVENT_STOP;
      }
      return Clutter.EVENT_PROPAGATE;
    });

    this.connect('motion-event', (actor, event) => {
      if (this._isDragging) {
        const [x, y] = event.get_coords();
        this.set_position(x - this._offsetX, y - this._offsetY);
        return Clutter.EVENT_STOP;
      }
      return Clutter.EVENT_PROPAGATE;
    });

    this._cycleNextText();
    this._timeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 4200, () => {
      this._cycleNextText();
      return GLib.SOURCE_CONTINUE;
    });

    // Check desktop state monitor
    this._checkWindowState();
    this._windowListener = global.display.connect('notify::focus-window', () => {
      this._checkWindowState();
    });
  }

  _checkWindowState() {
    const focusWindow = global.display.focus_window;
    // Hide pill if any application window is active/focused
    if (focusWindow && focusWindow.window_type === Meta.WindowType.NORMAL) {
      this.hide();
    } else {
      this.show();
    }
  }

  _getNextUniqueText() {
    if (this._deck.length === 0) {
      this._deck = [...MESSAGES];
      for (let i = this._deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this._deck[i], this._deck[j]] = [this._deck[j], this._deck[i]];
      }
      if (this._deck.length > 1 && this._deck[this._deck.length - 1] === this._currentText) {
        const last = this._deck.pop();
        this._deck.unshift(last);
      }
    }
    return this._deck.pop();
  }

  _cycleNextText() {
    // Smooth fade out and slide animation effect
    this._label.ease({
      opacity: 0,
      translation_y: -6,
      duration: 250,
      mode: Clutter.AnimationMode.EASE_OUT_QUAD,
      onComplete: () => {
        this._currentText = this._getNextUniqueText();
        this._label.set_text(this._currentText);
        this._label.translation_y = 6;
        this._label.ease({
          opacity: 255,
          translation_y: 0,
          duration: 300,
          mode: Clutter.AnimationMode.EASE_OUT_QUAD
        });
      }
    });
  }

  destroy() {
    if (this._timeoutId) {
      GLib.Source.remove(this._timeoutId);
      this._timeoutId = null;
    }
    if (this._windowListener) {
      global.display.disconnect(this._windowListener);
      this._windowListener = null;
    }
    super.destroy();
  }
});

export default class AuraExtension extends Extension {
  enable() {
    this._pill = new AuraPill();
    Main.uiGroup.add_child(this._pill);

    const monitor = Main.layoutManager.primaryMonitor;
    this._pill.set_position(
      Math.floor(monitor.x + (monitor.width / 2) - 120),
      Math.floor(monitor.y + monitor.height - 70)
    );
  }

  disable() {
    if (this._pill) {
      Main.uiGroup.remove_child(this._pill);
      this._pill.destroy();
      this._pill = null;
    }
  }
}