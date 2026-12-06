// Photoshop ExtendScript (ES3) half of the PSD importer. Run by
// `frame-kit psd export` (src/cli/psd/export.ts), which prepends
// `var PSD_IMPORT = {...}` holding:
//   psd      absolute path of the PSD
//   out      absolute output folder (forward slashes)
//   dump     true to write layers.json
//   baseline { hide: [paths], show: [paths], clear: [group paths] }
//   renders  [{ name, show: [paths], hide: [paths],
//              fill?: [{ layer, color: "rrggbb" }], enableMask?: [paths],
//              layerMask?: path }] — already expanded
// Every render starts from the baseline, applies its own hide/show, then its
// fills and masks, and is saved as a flattened full-canvas PNG at
// <out>/raw/<name>.png. A layerMask render instead hides everything and draws
// that layer's mask alone. Whatever a render adds or turns on is taken away
// again before the next one, and the document itself is never saved.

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

  function layerDesc(l) {
    var ref = new ActionReference();
    ref.putIdentifier(charIDToTypeID("Lyr "), l.id);
    return executeActionGet(ref);
  }
  function hex2(v) {
    var s = Math.max(0, Math.min(255, Math.round(v))).toString(16);
    return s.length < 2 ? "0" + s : s;
  }

  // A solid-fill or shape layer's own colour, as six hex digits, or null.
  function fillColor(l) {
    try {
      var d = layerDesc(l);
      var adj = d.getList(stringIDToTypeID("adjustment")).getObjectValue(0);
      var c = adj.getObjectValue(charIDToTypeID("Clr "));
      return (
        hex2(c.getDouble(charIDToTypeID("Rd  "))) +
        hex2(c.getDouble(charIDToTypeID("Grn "))) +
        hex2(c.getDouble(charIDToTypeID("Bl  ")))
      );
    } catch (e) {
      return null;
    }
  }

  // { pixel, enabled, vector } when the layer has a layer or vector mask.
  function maskInfo(l) {
    try {
      var d = layerDesc(l);
      var key = function (k) {
        var id = stringIDToTypeID(k);
        return d.hasKey(id) && d.getBoolean(id);
      };
      var m = {
        pixel: key("hasUserMask"),
        enabled: key("userMaskEnabled"),
        vector: key("hasVectorMask"),
      };
      return m.pixel || m.vector ? m : null;
    } catch (e) {
      return null;
    }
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
      var mask = maskInfo(l);
      if (mask) n.mask = mask;
      if (l.typename === "LayerSet") {
        n.children = dumpTree(l);
      } else {
        n.kind = String(l.kind);
        n.clipped = l.grouped;
        if (l.kind === LayerKind.TEXT) n.text = textInfo(l);
        if (l.kind === LayerKind.SOLIDFILL) {
          var color = fillColor(l);
          if (color) n.fill = color;
        }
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

  // ---- fills and masks ----

  // Make `l` the active layer without changing what is visible.
  function select(l) {
    var ref = new ActionReference();
    ref.putIdentifier(charIDToTypeID("Lyr "), l.id);
    var d = new ActionDescriptor();
    d.putReference(charIDToTypeID("null"), ref);
    d.putBoolean(charIDToTypeID("MkVs"), false);
    executeAction(charIDToTypeID("slct"), d, DialogModes.NO);
  }

  // A Solid Color fill directly above `target`, clipped to it, so it covers
  // exactly the pixels `target` draws: Proxyshop's create_color_layer, placed
  // explicitly rather than wherever Photoshop puts a new layer.
  function addFill(target, hex) {
    select(target);
    var rgb = new ActionDescriptor();
    rgb.putDouble(charIDToTypeID("Rd  "), parseInt(hex.substr(0, 2), 16));
    rgb.putDouble(charIDToTypeID("Grn "), parseInt(hex.substr(2, 2), 16));
    rgb.putDouble(charIDToTypeID("Bl  "), parseInt(hex.substr(4, 2), 16));
    var solid = new ActionDescriptor();
    solid.putObject(charIDToTypeID("Clr "), charIDToTypeID("RGBC"), rgb);
    var content = new ActionDescriptor();
    content.putObject(charIDToTypeID("Type"), stringIDToTypeID("solidColorLayer"), solid);
    var ref = new ActionReference();
    ref.putClass(stringIDToTypeID("contentLayer"));
    var d = new ActionDescriptor();
    d.putReference(charIDToTypeID("null"), ref);
    d.putObject(charIDToTypeID("Usng"), stringIDToTypeID("contentLayer"), content);
    executeAction(charIDToTypeID("Mk  "), d, DialogModes.NO);
    var fill = doc.activeLayer;
    fill.move(target, ElementPlacement.PLACEBEFORE);
    fill.grouped = true;
    return fill;
  }

  function setMaskEnabled(l, on) {
    var ref = new ActionReference();
    ref.putIdentifier(charIDToTypeID("Lyr "), l.id);
    var props = new ActionDescriptor();
    props.putBoolean(charIDToTypeID("UsrM"), on);
    var d = new ActionDescriptor();
    d.putReference(charIDToTypeID("null"), ref);
    d.putObject(charIDToTypeID("T   "), charIDToTypeID("Lyr "), props);
    executeAction(charIDToTypeID("setd"), d, DialogModes.NO);
  }

  function requireMask(l, path) {
    var m = maskInfo(l);
    if (!m || !m.pixel) throw new Error("No layer mask: " + path);
    return m;
  }

  // A new top-level layer holding `l`'s layer mask as white, with every other
  // top-level layer hidden. The mask's area outside its bounds counts too.
  function maskAlone(l, path) {
    requireMask(l, path);
    for (var i = 0; i < doc.layers.length; i++) setVisible(doc.layers[i], false);
    select(l);
    var sel = new ActionReference();
    sel.putProperty(charIDToTypeID("Chnl"), charIDToTypeID("fsel"));
    var mask = new ActionReference();
    mask.putEnumerated(charIDToTypeID("Chnl"), charIDToTypeID("Chnl"), charIDToTypeID("Msk "));
    var d = new ActionDescriptor();
    d.putReference(charIDToTypeID("null"), sel);
    d.putReference(charIDToTypeID("T   "), mask);
    executeAction(charIDToTypeID("setd"), d, DialogModes.NO);
    var layer = doc.artLayers.add();
    layer.move(doc.layers[0], ElementPlacement.PLACEBEFORE);
    var white = new SolidColor();
    white.rgb.hexValue = "FFFFFF";
    doc.selection.fill(white);
    doc.selection.deselect();
    return layer;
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
      // What this render adds or turns on, taken away again before the next.
      var added = [];
      var masked = [];
      try {
        restore();
        var k, l;
        if (job.layerMask) {
          added.push(maskAlone(find(job.layerMask), job.layerMask));
        } else {
          applyBaseline();
          for (k = 0; k < (job.hide || []).length; k++) setVisible(find(job.hide[k]), false);
          for (k = 0; k < (job.show || []).length; k++) showWithParents(find(job.show[k]));
          for (k = 0; k < (job.enableMask || []).length; k++) {
            l = find(job.enableMask[k]);
            if (!requireMask(l, job.enableMask[k]).enabled) {
              setMaskEnabled(l, true);
              masked.push(l);
            }
          }
          for (k = 0; k < (job.fill || []).length; k++) {
            added.push(addFill(find(job.fill[k].layer), job.fill[k].color));
          }
        }
        var target = new File(cfg.out + "/raw/" + job.name + ".png");
        if (!target.parent.exists) target.parent.create();
        doc.saveAs(target, png, true, Extension.LOWERCASE);
        say("[" + (r + 1) + "/" + renders.length + "] " + job.name);
      } catch (e) {
        errors.push(job.name + ": " + e);
        say("ERROR " + job.name + ": " + e);
      } finally {
        try {
          for (k = added.length - 1; k >= 0; k--) added[k].remove();
          for (k = 0; k < masked.length; k++) setMaskEnabled(masked[k], false);
        } catch (e) {
          // Every later render would start from a changed document.
          errors.push("cleaning up after " + job.name + ": " + e);
          say("ERROR cleaning up after " + job.name + ", stopping: " + e);
          r = renders.length;
        }
      }
    }
  } catch (e) {
    // Without this a failed dump or baseline would still end in "DONE".
    errors.push(String(e));
    say("ERROR " + e);
  } finally {
    restore();
    if (opened) doc.close(SaveOptions.DONOTSAVECHANGES);
    app.preferences.rulerUnits = oldUnits;
    say(errors.length ? "DONE with " + errors.length + " error(s)" : "DONE");
    log.close();
  }
})();
