"use strict";
/* Start: load saved profiles, open the right screen, tell a host app we are ready. */
load(); renderAvPick(); Pwa.note();
if (!Bridge.boot()) { if (me()) openHome(); else openWho(); }
Bridge.emit("ready", { version: APP.version, profiles: DATA.profiles.length });
