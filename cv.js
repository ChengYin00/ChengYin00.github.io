/* CV builder. Reads the English content of the homepage (index.html) and lays it out
   as a PDF in the format of the owner's LaTeX CV. There is no second copy of the content:
   edit the page and the exported CV follows. */
(function (root) {
  function buildCV(jsPDF, document) {
    var doc = new jsPDF({ unit: 'pt', format: 'a4' });
    var PW = doc.internal.pageSize.getWidth(), PH = doc.internal.pageSize.getHeight();
    var M = 40, X0 = M, X1 = PW - M, SZ = 10, LH = 12.6, y = M + 18;

    function T(el) {
      if (!el) return '';
      var c = el.cloneNode(true);
      Array.prototype.slice.call(c.querySelectorAll('.zh')).forEach(function (n) { n.parentNode.removeChild(n); });
      return c.textContent.replace(/\s+/g, ' ').trim();
    }
    function Q(sel, r) { return (r || document).querySelector(sel); }
    function QA(sel, r) { return Array.prototype.slice.call((r || document).querySelectorAll(sel)); }

    function font(style, size) { doc.setFont('times', style || 'normal'); doc.setFontSize(size || SZ); }
    /* Measured without kerning, because the text is drawn without it. */
    function width(t, style, size) { font(style, size); return doc.getStringUnitWidth(t, { doKerning: false }) * doc.getFontSize(); }
    function need(h) { if (y + h > PH - M) { doc.addPage(); y = M + 8; } }

    /* runs: [[text, style], ...] wrapped between x and maxX. */
    function rich(runs, x, maxX) {
      var lines = [[]], cx = x;
      runs.forEach(function (r) {
        var style = r[1] || 'normal';
        String(r[0]).split(/(\s+)/).forEach(function (tok) {
          if (!tok) return;
          var space = /^\s+$/.test(tok);
          var w = width(space ? ' ' : tok, style);
          if (!space && cx + w > maxX && lines[lines.length - 1].length) { lines.push([]); cx = x; }
          if (space && cx === x) return;
          lines[lines.length - 1].push([space ? ' ' : tok, style, cx]);
          cx += w;
        });
      });
      lines.forEach(function (ln) {
        need(LH);
        var i = 0;
        while (i < ln.length) {
          var j = i, s = ln[i][1], txt = '';
          while (j < ln.length && ln[j][1] === s) { txt += ln[j][0]; j++; }
          font(s); doc.text(txt, ln[i][2], y);
          i = j;
        }
        y += LH;
      });
    }

    function smallCaps(text, x, yy, big, small, style, dry) {
      var cx = x;
      text.split(/(\s+)/).forEach(function (wd) {
        if (!wd) return;
        if (/^\s+$/.test(wd)) { cx += width(' ', style, big); return; }
        var first = wd.charAt(0).toUpperCase(), rest = wd.slice(1).toUpperCase();
        var fw = width(first, style, big); if (!dry) doc.text(first, cx, yy); cx += fw;
        if (rest) { var rw = width(rest, style, small); if (!dry) doc.text(rest, cx, yy); cx += rw; }
      });
      return cx - x;
    }

    function section(title) {
      need(40); y += 7;
      smallCaps(title, X0, y, 11.5, 9.2, 'bold');
      y += 3.5; doc.setLineWidth(0.6); doc.line(X0, y, X1, y); y += 12;
    }

    function row(runs, right, rightStyle, x) {
      need(LH);
      var rw = right ? width(right, rightStyle) : 0;
      if (right) { font(rightStyle); doc.text(right, X1 - rw, y); }
      rich(runs, x || X0, X1 - (right ? rw + 12 : 0));
    }

    function bullet(runs, right) {
      need(LH);
      font('normal'); doc.text('•', X0 + 8, y);
      row(runs, right, 'normal', X0 + 18);
    }

    function centered(text, style, size) {
      var w = width(text, style, size);
      doc.text(text, (PW - w) / 2, y);
      return (PW - w) / 2;
    }

    /* Header */
    var name = T(Q('.hero h1')) || 'Curriculum Vitae';
    var nw = smallCaps(name, 0, 0, 26, 20.5, 'normal', true);
    smallCaps(name, (PW - nw) / 2, y, 26, 20.5, 'normal');
    y += 15;
    centered(T(Q('.role')), 'normal', SZ);
    y += LH;
    var items = [];
    var mail = Q('#mail');
    if (mail) items.push({ text: T(mail), url: mail.getAttribute('href') });
    QA('[data-cv-link]').forEach(function (a) {
      var href = a.getAttribute('href');
      items.push({ text: href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), url: href });
    });
    var sep = '   |   ';
    var line = items.map(function (i) { return i.text; }).join(sep);
    var cx = centered(line, 'normal', SZ);
    items.forEach(function (i, k) {
      var w = width(i.text, 'normal', SZ);
      doc.link(cx, y - 9, w, 12, { url: i.url });
      cx += w + (k < items.length - 1 ? width(sep, 'normal', SZ) : 0);
    });
    y += 10;

    /* Education */
    var stages = QA('#path .stage');
    section('Education');
    stages.forEach(function (st) {
      var inst = st.getAttribute('data-cv-name') || T(Q('h3', st));
      var place = st.getAttribute('data-place');
      var runs = [[inst, 'bold']];
      if (place) runs.push([' | ', 'normal'], [place, 'italic']);
      row(runs, T(Q('.when', st)), 'normal');
      var note = Q('.stage-n.en', st);
      row([[T(Q('[data-cv="degree"]', note)), 'italic']], T(Q('[data-cv="gpa"]', note)), 'bolditalic');
      y += 3;
    });

    /* Research focus */
    var focus = QA('#research .duo li');
    if (focus.length) {
      section('Research Focus');
      focus.forEach(function (li) {
        bullet([[T(Q('h3', li)) + ' (' + T(Q('.period', li)) + '): ', 'bold'], [T(Q('.body.en', li)), 'normal']]);
      });
    }

    /* Publications */
    section('Selected Publications');
    QA('#pubs > li').forEach(function (li) {
      var runs = [];
      Array.prototype.slice.call(Q('.pub-a', li).childNodes).forEach(function (n) {
        var t = n.textContent.replace(/\s+/g, ' ');
        if (t) runs.push([t, n.nodeType === 1 ? 'bold' : 'normal']);
      });
      var venue = T(Q('.pub-v cite', li));
      var rest = T(Q('.pub-v', li)).slice(venue.length);
      runs.push([', “' + T(Q('.pub-t', li)) + ',” in ', 'normal'], [venue, 'bolditalic'], [rest, 'normal']);
      var a = Q('[data-cv="url"]', li);
      if (a) runs.push([', ' + a.getAttribute('href'), 'normal']);
      runs.push(['.', 'normal']);
      QA('[data-cv="metric"], [data-cv="note"]', li).forEach(function (m) { runs.push([' (' + T(m) + ')', 'bold']); });
      bullet(runs);
      y += 3;
    });

    /* Research experience: titles and dates */
    section('Research Experience');
    var n = 0;
    stages.forEach(function (st) {
      var projects = QA('.proj li', st);
      if (!projects.length) return;
      var note = Q('.stage-n.en', st);
      need(LH * 2);
      rich([[T(Q('h3', st)), 'bold'], [' | ', 'normal'], [T(Q('[data-cv="degree"]', note)), 'italic']], X0, X1);
      projects.forEach(function (p) {
        n += 1;
        row([[n + '. ' + T(Q('.t.en', p)), 'bolditalic']], T(Q('.d', p)), 'normal', X0 + 8);
      });
      y += 3;
    });

    /* Honors */
    section('Selected Honors & Awards');
    QA('#honor-list > li').forEach(function (li) {
      var en = Q('.n .en', li);
      var issuer = T(Q('small', en));
      var title = T(en);
      if (issuer) title = title.slice(0, title.length - issuer.length).trim();
      bullet([[title + (issuer ? ', ' + issuer : ''), 'normal']], T(Q('.y', li)));
    });

    /* Skills */
    var tools = QA('#research .tools');
    if (tools.length) {
      section('Skills');
      tools.forEach(function (p) {
        var label = T(Q('strong', p));
        bullet([[label + ': ', 'bold'], [T(p).slice(label.length).trim(), 'normal']]);
      });
    }

    /* Leadership, volunteering, interests */
    var beyond = QA('#beyond .trio li');
    if (beyond.length) {
      section('Leadership, Volunteering & Interests');
      beyond.forEach(function (li) {
        bullet([[T(Q('h3', li)) + ': ', 'bold'], [T(Q('p.en', li)), 'normal']]);
      });
    }

    return doc;
  }
  root.buildCV = buildCV;
})(typeof window !== 'undefined' ? window : globalThis);
