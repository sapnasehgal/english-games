/*
 * Cove.Room: online rooms for multiplayer games (Supabase Realtime, no database tables).
 *
 *   const room = new Cove.Room({ game: "city-race", code: "K7QM", me: { name, role },
 *                                onPlayers(list), onMessage(msg) });
 *   await room.join();             // connects; resolves when connected
 *   room.share({ pos: 3 });        // share my game state (everyone sees it in onPlayers)
 *   room.update({ name: "…" });    // change my presence (join info). Use rarely: Supabase limits it!
 *   room.send("start", { seed });  // a message to everyone in the room (me too)
 *   room.leave();
 *
 * Who is in the room = "presence" (disappears automatically when they close the page).
 * Game state (positions, points) goes by broadcast with share(): Supabase blocks a client that
 * updates its presence too often ("Client presence rate limit exceeded"), so never track per answer.
 * Roles: "host" (made the room and races), "teacher" (made the room, watches only), "player".
 * Nothing is stored: rooms exist only while people are in them.
 */
(function (global) {
  "use strict";
  const Cove = (global.Cove = global.Cove || {});
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I, easy to read aloud

  class Room {
    constructor({ game, code, me, onPlayers, onMessage, onStatus }) {
      this.game = game;
      this.code = String(code || "").toUpperCase();
      this.id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      this.me = Object.assign({ id: this.id, joinedAt: Date.now() }, me);
      this.onPlayers = onPlayers || (() => {});
      this.onMessage = onMessage || (() => {});
      this.onStatus = onStatus || (() => {});
      this.players = [];
      this.present = [];   // presence metas
      this.states = {};    // id -> latest shared game state
      this.channel = null;
      this.seen = new Set();
    }
    static makeCode() {
      let c = "";
      for (let i = 0; i < 4; i++) c += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
      return c;
    }
    static cleanCode(text) { return String(text || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4); }
    static available() { return !!(Cove.Auth && Cove.Auth.supabase && Cove.Auth.supabase.channel); }

    join() {
      const sb = Cove.Auth && Cove.Auth.supabase;
      if (!sb) return Promise.reject(new Error("Online play isn't available right now."));
      this.channel = sb.channel(`cove-${this.game}-${this.code}`, {
        config: { broadcast: { self: true, ack: false }, presence: { key: this.id } }
      });
      this.channel.on("presence", { event: "sync" }, () => {
        const st = this.channel.presenceState();
        this.present = Object.keys(st).map((k) => st[k][st[k].length - 1]).filter(Boolean)
          .sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
        const joinedNow = this.present.some((p) => p.id !== this.id && !this.seen.has(p.id));
        this.present.forEach((p) => this.seen.add(p.id));
        if (joinedNow && Object.keys(this.states[this.id] || {}).length) this.share({});   // tell newcomers where I am
        this.merge();
      });
      this.channel.on("broadcast", { event: "msg" }, ({ payload }) => {
        if (!payload) return;
        if (payload.type === "_state") {
          this.states[payload.from] = Object.assign(this.states[payload.from] || {}, payload.state);
          this.merge();
          return;
        }
        this.onMessage(payload);
      });
      return new Promise((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => { if (!settled) { settled = true; reject(new Error("We couldn't connect. Check your internet and try again.")); } }, 12000);
        this.channel.subscribe(async (status) => {
          this.onStatus(status);
          if (status === "SUBSCRIBED") {
            await this.channel.track(this.me);
            if (!settled) { settled = true; clearTimeout(timer); resolve(this); }
          } else if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT") && !settled) {
            settled = true; clearTimeout(timer);
            reject(new Error("We couldn't connect. Check your internet and try again."));
          }
        });
      });
    }
    merge() {
      this.players = this.present.map((p) => Object.assign({}, p, this.states[p.id] || {}));
      this.onPlayers(this.players);
    }
    share(changes) {
      this.states[this.id] = Object.assign(this.states[this.id] || {}, changes);
      this.send("_state", { state: this.states[this.id] });
    }
    update(changes) {
      Object.assign(this.me, changes);
      if (this.channel) this.channel.track(this.me);
    }
    send(type, data) {
      if (!this.channel) return;
      this.channel.send({ type: "broadcast", event: "msg", payload: Object.assign({ type, from: this.id, at: Date.now() }, data || {}) });
    }
    leave() {
      if (this.channel) { try { this.channel.untrack(); this.channel.unsubscribe(); } catch (e) { /* already gone */ } }
      this.channel = null;
    }
  }

  // Same numbers on every device for the same seed (so everyone gets the same questions)
  Room.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  Room.shuffle = function (list, rnd) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  Cove.Room = Room;
})(typeof window !== "undefined" ? window : globalThis);
