/** CSS for everything inside the READFLOW shadow root. */
export const UI_CSS = `
:host{--rf-accent:#4f46e5;--rf-ui-scale:1;
  --rf-bg:#ffffff;--rf-surface:#ffffff;--rf-surface-2:#f4f5f8;--rf-text:#16181d;--rf-muted:#5b6170;--rf-border:#d9dce3;
  --rf-shadow:0 12px 40px rgba(15,18,30,.18),0 2px 8px rgba(15,18,30,.08);
  --rf-font:"Inter","Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;
  --rf-danger:#c62828;--rf-ok:#15803d}
:host([data-theme="dark"]){--rf-bg:#14161b;--rf-surface:#1b1e25;--rf-surface-2:#242832;--rf-text:#eef0f4;--rf-muted:#a4aab8;--rf-border:#353a47;--rf-shadow:0 12px 40px rgba(0,0,0,.55)}
:host([data-theme="sepia"]){--rf-bg:#f4ecd8;--rf-surface:#fbf5e6;--rf-surface-2:#efe4c9;--rf-text:#3b2f1e;--rf-muted:#6e5b3f;--rf-border:#d8c7a1}
*{box-sizing:border-box}
.rf-layer{position:fixed;inset:0;pointer-events:none}
.rf-layer-filter{z-index:1}.rf-layer-dim{z-index:2}.rf-layer-ruler{z-index:3}.rf-layer-chrome{z-index:4}.rf-layer-float{z-index:5}
.rf-filter{position:fixed;inset:0;pointer-events:none}
.rf-dim{position:fixed;pointer-events:none;transition:none}
.rf-band{position:fixed;pointer-events:none;border-radius:4px}
.rf-band-line{position:absolute;left:0;right:0;bottom:-2px;height:2px;background:var(--rf-accent);opacity:.8}

/* ---------- shared controls ---------- */
.rf-card,.rf-panel,.rf-toast,.rf-bubble,.rf-bar,.rf-reader,.rf-mag,.rf-wordcard,.rf-imgbtn{font-family:var(--rf-font);color:var(--rf-text);
  font-size:calc(14px * var(--rf-ui-scale));line-height:1.5;letter-spacing:normal;word-spacing:normal;text-align:left;pointer-events:auto}
button,input,select,textarea{font:inherit;color:inherit}
.rf-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--rf-border);background:var(--rf-surface);color:var(--rf-text);
  border-radius:10px;padding:7px 12px;cursor:pointer;font-weight:600;font-size:.93em;min-height:34px}
.rf-btn:hover{background:var(--rf-surface-2)}
.rf-btn-primary{background:var(--rf-accent);border-color:var(--rf-accent);color:#fff}
.rf-btn-primary:hover{filter:brightness(1.08);background:var(--rf-accent)}
.rf-btn-sm{padding:4px 9px;min-height:28px;font-size:.86em}
.rf-icon-btn{border:0;background:transparent;color:var(--rf-muted);width:32px;height:32px;border-radius:8px;cursor:pointer;font-size:18px;display:inline-grid;place-items:center}
.rf-icon-btn:hover{background:var(--rf-surface-2);color:var(--rf-text)}
:is(button,input,select,textarea,[tabindex]):focus-visible{outline:3px solid var(--rf-accent);outline-offset:2px}
.rf-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* ---------- toasts ---------- */
.rf-toasts{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;align-items:center}
.rf-toast{display:flex;align-items:center;gap:10px;background:var(--rf-surface);border:1px solid var(--rf-border);box-shadow:var(--rf-shadow);border-radius:12px;padding:8px 8px 8px 14px;max-width:min(560px,92vw)}
.rf-toast-dot{width:8px;height:8px;border-radius:50%;background:var(--rf-accent);flex:none}
.rf-tone-warn .rf-toast-dot{background:#d97706}.rf-tone-error .rf-toast-dot{background:var(--rf-danger)}

/* ---------- progress ---------- */
.rf-progress{position:fixed;top:0;left:0;right:0;height:5px;background:rgba(127,127,127,.18);pointer-events:none}
.rf-progress-fill{height:100%;background:var(--rf-accent);transform-origin:left;transform:scaleX(0)}
.rf-progress-label{position:fixed;top:8px;right:12px;font:600 12px/1.2 var(--rf-font);background:var(--rf-surface);color:var(--rf-text);border:1px solid var(--rf-border);border-radius:999px;padding:4px 10px;box-shadow:var(--rf-shadow);opacity:.92}

/* ---------- selection bubble ---------- */
.rf-bubble{position:fixed;display:flex;gap:2px;background:var(--rf-surface);border:1px solid var(--rf-border);border-radius:12px;box-shadow:var(--rf-shadow);padding:3px}
.rf-bubble button{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;border-radius:9px;padding:6px 10px;cursor:pointer;font-weight:650;font-size:.9em;color:var(--rf-text)}
.rf-bubble button:hover{background:var(--rf-surface-2)}
.rf-logo{width:18px;height:18px;border-radius:6px;background:var(--rf-accent);color:#fff;display:inline-grid;place-items:center;font:800 11px/1 var(--rf-font)}

/* ---------- assistant panel ---------- */
.rf-panel{position:fixed;width:min(400px,94vw);max-height:min(640px,86vh);display:flex;flex-direction:column;background:var(--rf-surface);
  border:1px solid var(--rf-border);border-radius:16px;box-shadow:var(--rf-shadow);overflow:hidden}
.rf-panel-head{display:flex;align-items:center;gap:8px;padding:10px 10px 10px 14px;border-bottom:1px solid var(--rf-border);cursor:move;user-select:none}
.rf-panel-head h2{font-size:1em;margin:0;flex:1;font-weight:700}
.rf-panel-body{padding:12px 14px;overflow:auto;display:flex;flex-direction:column;gap:12px}
.rf-orig{background:var(--rf-surface-2);border-radius:10px;padding:8px 10px;font-size:.9em;color:var(--rf-muted)}
.rf-orig summary{cursor:pointer;font-weight:650;color:var(--rf-text)}
.rf-orig p{margin:.4em 0 0;white-space:pre-wrap;max-height:9em;overflow:auto}
.rf-actions{display:flex;flex-wrap:wrap;gap:6px}
.rf-chip{border:1px solid var(--rf-border);background:var(--rf-surface);border-radius:999px;padding:5px 11px;cursor:pointer;font-weight:600;font-size:.88em}
.rf-chip:hover{border-color:var(--rf-accent)}
.rf-chip[aria-pressed="true"]{background:var(--rf-accent);border-color:var(--rf-accent);color:#fff}
.rf-result{font-size:1em;line-height:1.65}
.rf-result h3,.rf-result h4,.rf-result h5{margin:.7em 0 .3em;font-size:1.02em}
.rf-result p{margin:.45em 0}
.rf-result ul,.rf-result ol{margin:.4em 0;padding-left:1.3em}
.rf-result li{margin:.25em 0}
.rf-result mark{background:#fde68a;color:#111;border-radius:3px;padding:0 .15em}
.rf-result blockquote{margin:.4em 0;padding-left:.7em;border-left:3px solid var(--rf-accent)}
.rf-result code{background:var(--rf-surface-2);padding:0 .25em;border-radius:4px}
.rf-turn-q{font-weight:650;margin-top:.8em;padding-top:.6em;border-top:1px dashed var(--rf-border)}
.rf-loading{display:flex;flex-direction:column;gap:8px}
.rf-skel{height:12px;border-radius:6px;background:linear-gradient(90deg,var(--rf-surface-2),var(--rf-border),var(--rf-surface-2));background-size:200% 100%;animation:rfsh 1.2s linear infinite}
:host([data-reduce-motion]) .rf-skel{animation:none}
@keyframes rfsh{to{background-position:-200% 0}}
.rf-error{border:1px solid color-mix(in srgb,var(--rf-danger) 40%,transparent);background:color-mix(in srgb,var(--rf-danger) 8%,transparent);border-radius:10px;padding:10px;color:var(--rf-text)}
.rf-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.rf-followup{display:flex;gap:6px;padding:10px 14px;border-top:1px solid var(--rf-border)}
.rf-followup input{flex:1;border:1px solid var(--rf-border);background:var(--rf-bg);border-radius:10px;padding:8px 10px}
.rf-select{border:1px solid var(--rf-border);background:var(--rf-bg);border-radius:8px;padding:5px 8px}
.rf-consent h3{margin:0 0 .4em;font-size:1.02em}
.rf-consent ul{margin:.3em 0 .6em;padding-left:1.2em;color:var(--rf-muted)}
.rf-muted{color:var(--rf-muted);font-size:.9em}

/* ---------- speech / stepper bars ---------- */
.rf-bar{position:fixed;right:18px;bottom:18px;display:flex;align-items:center;gap:4px;background:var(--rf-surface);border:1px solid var(--rf-border);border-radius:14px;box-shadow:var(--rf-shadow);padding:6px 8px}
.rf-bar .rf-bar-label{font-weight:650;font-size:.86em;padding:0 6px;color:var(--rf-muted);min-width:4.5em}
.rf-step-word{font-size:calc(34px * var(--rf-ui-scale));font-weight:700;padding:4px 16px;min-width:6em;text-align:center}
.rf-bar-stepper{left:50%;right:auto;transform:translateX(-50%);bottom:26px}

/* ---------- magnifier ---------- */
.rf-mag{position:fixed;left:50%;transform:translateX(-50%);width:min(900px,94vw);background:var(--rf-surface);border:2px solid var(--rf-accent);border-radius:14px;box-shadow:var(--rf-shadow);padding:14px 20px;pointer-events:none;font-weight:600}

/* ---------- word card ---------- */
.rf-wordcard{position:fixed;width:min(340px,92vw);background:var(--rf-surface);border:1px solid var(--rf-border);border-radius:14px;box-shadow:var(--rf-shadow);padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.rf-wordcard h2{margin:0;font-size:1.25em}
.rf-imgbtn{position:fixed}

/* ---------- reader view ---------- */
.rf-reader{position:fixed;inset:0;background:var(--rd-bg);color:var(--rd-fg);overflow:auto;pointer-events:auto}
.rf-reader-bar{position:sticky;top:0;display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;padding:10px;background:var(--rd-bg);border-bottom:1px solid color-mix(in srgb,var(--rd-fg) 15%,transparent);z-index:2}
.rf-reader-bar .rf-btn{background:transparent;color:var(--rd-fg);border-color:color-mix(in srgb,var(--rd-fg) 25%,transparent)}
.rf-reader-doc{max-width:var(--rd-width,68ch);margin:0 auto;padding:32px 24px 120px;font-family:var(--rd-font);font-size:var(--rd-size);line-height:var(--rd-lh);letter-spacing:var(--rd-ls);word-spacing:var(--rd-ws)}
.rf-reader-doc h1{font-size:1.9em;line-height:1.25;margin:.2em 0 .6em}
.rf-reader-doc h2,.rf-reader-doc h3,.rf-reader-doc h4{line-height:1.3;margin:1.4em 0 .5em}
.rf-reader-doc p,.rf-reader-doc li,.rf-reader-doc blockquote{margin:0 0 var(--rd-ps)}
.rf-reader-doc img{max-width:100%;height:auto;border-radius:8px}
.rf-reader-doc figure{margin:1em 0}.rf-reader-doc figcaption{font-size:.85em;opacity:.8}
.rf-reader-doc a{color:var(--rd-link)}
.rf-reader-doc pre{white-space:pre-wrap;background:color-mix(in srgb,var(--rd-fg) 7%,transparent);padding:12px;border-radius:8px;font-size:.85em}
.rf-reader-doc table{border-collapse:collapse;font-size:.9em}.rf-reader-doc td,.rf-reader-doc th{border:1px solid color-mix(in srgb,var(--rd-fg) 25%,transparent);padding:4px 8px}
.rf-reader-doc .rf-simplified{border-left:4px solid var(--rf-accent);padding:6px 12px;margin:-.4em 0 1em;background:color-mix(in srgb,var(--rf-accent) 8%,transparent);border-radius:0 8px 8px 0}
.rf-para-tools{display:block;margin:-.6em 0 .8em;opacity:.0;transition:opacity .15s}
.rf-reader-doc p:hover + .rf-para-tools,.rf-para-tools:hover,.rf-para-tools:focus-within{opacity:1}

/* highlights inside the shadow tree (reader view) */
::highlight(rf-sentence){background-color:#fef08a;color:#111}
::highlight(rf-word){background-color:#93c5fd;color:#000}
::highlight(rf-hover){background-color:rgba(254,240,138,.7)}
::highlight(rf-step){background-color:#93c5fd;color:#000}
`;
