// Photoshop ExtendScript (ES3) half of the PSD importer. Run by
// `frame-kit psd export` (src/cli/psd/export.ts), which prepends
// `var PSD_IMPORT = {...}` holding:
//   psd      absolute path of the PSD
//   out      absolute output folder (forward slashes)
//   dump     true to write layers.json
//   baseline { hide: [paths], show: [paths], clear: [group paths] }
//   renders  [{ name, show: [paths], hide: [paths] }] — already expanded
// Every render starts from the baseline, applies its own hide/show, and is
// saved as a flattened full-canvas PNG at <out>/raw/<name>.png. The document
// itself is never saved.

/* global PSD_IMPORT */

(function () {
  var cfg = PSD_IMPORT;
  var log = new File(cfg.out + "/export.log");
  log.encoding = "UTF-8";
  log.open("w");
  function say(s) {
    log.writeln(s);
    log.close();
    log.open("a");
  }

  // ---- tiny JSON writer (ExtendScript has no JSON object) ----
  function q(s) {
    return (
      '"' +
      String(s)
        .replace(/\\/g, "\\\\")
        .replace(/"/g, '\\"')
        .replace(/\r/g, "\\r")
        .replace(/\n/g, "\\n")
        .replace(/\t/g, "\\t")
        .replace(/[\u0000-\u001f]/g, " ") +
      '"'
    );
  }
  function json(v) {
    if (v === null || v === undefined) return "null";
    if (typeof v === "number") return isFinite(v) ? String(v) : "null";
    if (typeof v === "boolean") return v ? "true" : "false";
    if (typeof v === "string") return q(v);
    if (v instanceof Array) {
      var a = [];
      for (var i = 0; i < v.length; i++) a.push(json(v[i]));
      return "[" + a.join(",") + "]";
    }
    var o = [];
    for (var k in v) if (v.hasOwnProperty(k)) o.push(q(k) + ":" + json(v[k]));
    return "{" + o.join(",") + "}";
  }

  // ---- layers ----
  function child(node, name) {
    if (!node.layers) return null;
    for (var j = 0; j < node.layers.length; j++) {
      if (node.layers[j].name === name) return node.layers[j];
    }
    return null;
  }
  // Paths are "/"-separated, but names may contain "/" ("Power / Toughness"):
  // at each level, the longest run of segments that names a child wins.
  function find(path) {
    var parts = path.split("/");
    var node = doc;
    var i = 0;
    while (i < parts.length) {
      var hit = null;
      for (var j = parts.length; j > i && !hit; j--) {
        hit = child(node, parts.slice(i, j).join("/"));
        if (hit) i = j;
      }
      if (!hit) throw new Error("No layer: " + path);
      node = hit;
    }
    return node;
  }
  function eachLayer(container, fn) {
    for (var i = 0; i < container.layers.length; i++) {
      var l = container.layers[i];
      fn(l);
      if (l.typename === "LayerSet") eachLayer(l, fn);
    }
  }
  function px(v) {
    return Math.round(v.as("px"));
  }
  function bounds(l) {
    var b = l.bounds;
    return [px(b[0]), px(b[1]), px(b[2]), px(b[3])];
  }

  // Effective type size and leading from the Action Manager: the DOM's
  // textItem.size ignores the layer's transform.
  function textInfo(l) {
    var info = {};
    try {
      var t = l.textItem;
      info.contents = t.contents;
      info.font = t.font;
      info.justification = String(t.justification);
      try {
        info.color = t.color.rgb.hexValue;
      } catch (e) {}
    } catch (e) {}
    try {
      var ref = new ActionReference();
      ref.putIdentifier(charIDToTypeID("Lyr "), l.id);
      var d = executeActionGet(ref);
      var tk = d.getObjectValue(stringIDToTypeID("textKey"));
      var yy = 1;
      if (tk.hasKey(stringIDToTypeID("transform"))) {
        yy = tk.getObjectValue(stringIDToTypeID("transform")).getDouble(stringIDToTypeID("yy"));
      }
      var ranges = tk.getList(stringIDToTypeID("textStyleRange"));
      var st = ranges.getObjectValue(0).getObjectValue(stringIDToTypeID("textStyle"));
      var size = st.getUnitDoubleValue(stringIDToTypeID("size"));
      info.rawSize = size;
      info.yy = yy;
      // size is in points at 72 ppi of the document's own resolution.
      info.sizePx = (size * yy * doc.resolution) / 72;
      if (st.hasKey(stringIDToTypeID("tracking"))) info.tracking = st.getInteger(stringIDToTypeID("tracking"));
      if (st.hasKey(stringIDToTypeID("leading"))) {
        info.leadingPx = (st.getUnitDoubleValue(stringIDToTypeID("leading")) * yy * doc.resolution) / 72;
      }
      if (tk.hasKey(stringIDToTypeID("boundingBox"))) {
        var bb = tk.getObjectValue(stringIDToTypeID("boundingBox"));
        info.inkTop = bb.getUnitDoubleValue(stringIDToTypeID("top")) * yy;
      }
    } catch (e) {
      info.amError = String(e);
    }
    return info;
  }

  function dumpTree(container) {
    var out = [];
    for (var i = 0; i < container.layers.length; i++) {
      var l = container.layers[i];
      var n = {
        name: l.name,
        type: l.typename,
        visible: l.visible,
        opacity: Math.round(l.opacity),
        blend: String(l.blendMode),
        bounds: bounds(l),
      };
      if (l.typename === "LayerSet") {
        n.children = dumpTree(l);
      } else {
        n.kind = String(l.kind);
        n.clipped = l.grouped;
        if (l.kind === LayerKind.TEXT) n.text = textInfo(l);
      }
      out.push(n);
    }
    return out;
  }

  function writeText(path, text) {
    var f = new File(path);
    f.encoding = "UTF-8";
    f.open("w");
    f.write(text);
    f.close();
  }

  function setVisible(l, v) {
    if (l.visible !== v) l.visible = v;
  }
  function showWithParents(l) {
    var p = l;
    while (p && p.typename !== "Document") {
      setVisible(p, true);
      p = p.parent;
    }
  }

  // ---- run ----
  app.displayDialogs = DialogModes.NO;
  var oldUnits = app.preferences.rulerUnits;
  app.preferences.rulerUnits = Units.PIXELS;

  var file = new File(cfg.psd);
  var doc = null;
  var opened = false;
  for (var d = 0; d < app.documents.length; d++) {
    if (app.documents[d].fullName.fsName === file.fsName) doc = app.documents[d];
  }
  if (!doc) {
    say("opening " + file.fsName);
    doc = app.open(file);
    opened = true;
  }
  app.activeDocument = doc;
  say("doc " + doc.width.as("px") + "x" + doc.height.as("px") + " @" + doc.resolution);

  var original = [];
  eachLayer(doc, function (l) {
    original.push([l, l.visible]);
  });
  function restore() {
    for (var i = 0; i < original.length; i++) setVisible(original[i][0], original[i][1]);
  }

  var errors = [];
  try {
    if (cfg.dump) {
      writeText(
        cfg.out + "/layers.json",
        json({
          width: px(doc.width),
          height: px(doc.height),
          resolution: doc.resolution,
          layers: dumpTree(doc),
        }),
      );
      say("wrote layers.json");
    }

    var base = cfg.baseline || { hide: [], show: [], clear: [] };
    var applyBaseline = function () {
      var i, j, g;
      for (i = 0; i < (base.clear || []).length; i++) {
        g = find(base.clear[i]);
        setVisible(g, true);
        for (j = 0; j < g.layers.length; j++) setVisible(g.layers[j], false);
      }
      for (i = 0; i < (base.hide || []).length; i++) setVisible(find(base.hide[i]), false);
      for (i = 0; i < (base.show || []).length; i++) showWithParents(find(base.show[i]));
    };

    var renders = cfg.renders || [];
    var png = new PNGSaveOptions();
    png.compression = 1;
    png.interlaced = false;
    for (var r = 0; r < renders.length; r++) {
      var job = renders[r];
      try {
        restore();
        applyBaseline();
        var k;
        for (k = 0; k < (job.hide || []).length; k++) setVisible(find(job.hide[k]), false);
        for (k = 0; k < (job.show || []).length; k++) showWithParents(find(job.show[k]));
        var target = new File(cfg.out + "/raw/" + job.name + ".png");
        if (!target.parent.exists) target.parent.create();
        doc.saveAs(target, png, true, Extension.LOWERCASE);
        say("[" + (r + 1) + "/" + renders.length + "] " + job.name);
      } catch (e) {
        errors.push(job.name + ": " + e);
        say("ERROR " + job.name + ": " + e);
      }
    }
  } finally {
    restore();
    if (opened) doc.close(SaveOptions.DONOTSAVECHANGES);
    app.preferences.rulerUnits = oldUnits;
    say(errors.length ? "DONE with " + errors.length + " error(s)" : "DONE");
    log.close();
  }
})();
