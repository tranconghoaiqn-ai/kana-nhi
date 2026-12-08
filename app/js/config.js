"use strict";
/* App identity. tools/stamp.mjs keeps BUILD in step with sw.js so a new upload reaches installed copies. */
const APP = { id: "kana-nhi", version: "0.4.1", build: "6e69d0924f" };
/* Optional AI endpoint for Cú Sensei. Empty = the assistant works on this device with its own rules.
   When set (for example a Supabase Edge Function that calls an AI model), the app POSTs
   { context, question } and shows the { reply } text. Never put a secret key here: this file is public. */
const AI = { endpoint: "" };
